"""Validador simple de netlists KiCad (.net) y su CSV asociado."""
import csv
import os
import re
import sys

import pcbnew

ROOT = os.path.dirname(os.path.abspath(__file__))


def tokenize(text):
    pattern = re.compile(r'\(|\)|"(?:[^"\\]|\\.)*"|[^\s()]+')
    return pattern.findall(text)


def parse(tokens):
    it = iter(tokens)

    def node():
        token = next(it)
        if token != "(":
            if token.startswith('"'):
                return token[1:-1].replace('\\"', '"')
            return token
        items = []
        while True:
            token = next(it)
            if token == ")":
                return items
            if token == "(":
                items.append(node_from_open())
            else:
                if token.startswith('"'):
                    items.append(token[1:-1].replace('\\"', '"'))
                else:
                    items.append(token)

    def node_from_open():
        items = []
        while True:
            token = next(it)
            if token == ")":
                return items
            if token == "(":
                items.append(node_from_open())
            else:
                if token.startswith('"'):
                    items.append(token[1:-1].replace('\\"', '"'))
                else:
                    items.append(token)

    return node()


def find_all(node, key):
    out = []
    if isinstance(node, list):
        if node and node[0] == key:
            out.append(node)
        for child in node:
            out.extend(find_all(child, key))
    return out


def value(node, key, default=None):
    for child in node:
        if isinstance(child, list) and child and child[0] == key and len(child) > 1:
            return child[1]
    return default


def validate(net_path, csv_path):
    text = open(net_path, encoding="utf-8").read()
    if text.count("(") != text.count(")"):
        raise RuntimeError(f"Paréntesis desbalanceados en {net_path}")
    tree = parse(tokenize(text))
    if tree[0] != "export":
        raise RuntimeError("El netlist no empieza por (export ...)")

    components = find_all(tree, "comp")
    refs = [value(c, "ref") for c in components]
    if len(refs) != len(set(refs)):
        raise RuntimeError("Referencias duplicadas")

    nets = find_all(tree, "net")
    codes = [value(n, "code") for n in nets]
    if len(codes) != len(set(codes)):
        raise RuntimeError("Códigos de net duplicados")

    node_count = 0
    net_nodes = []
    for net in nets:
        net_name = value(net, "name")
        for node in find_all(net, "node"):
            ref = value(node, "ref")
            pin = value(node, "pin")
            if ref not in refs:
                raise RuntimeError(f"Nodo con referencia inexistente: {ref}")
            if not pin:
                raise RuntimeError(f"Nodo sin pin en {ref}")
            node_count += 1
            net_nodes.append((net_name, ref, pin))

    csv_rows = 0
    if os.path.exists(csv_path):
        with open(csv_path, encoding="utf-8") as f:
            csv_rows = max(0, sum(1 for _ in f) - 1)
        if csv_rows != node_count:
            raise RuntimeError(
                f"CSV ({csv_rows}) y netlist ({node_count}) no coinciden"
            )

    # Contraste contra la PCB real
    base = os.path.basename(net_path).replace(".net", ".kicad_pcb")
    pcb_path = os.path.join(ROOT, "pcb", base)
    if not os.path.exists(pcb_path):
        raise RuntimeError(f"No existe la PCB {pcb_path}")
    board = pcbnew.LoadBoard(pcb_path)
    padmap = {}
    for fp in board.GetFootprints():
        ref = fp.GetReference()
        for pad in fp.Pads():
            pin = pad.GetNumber()
            if pin:
                padmap[(ref, pin)] = pad.GetNetname()

    missing = []
    mismatched = []
    for net_name, ref, pin in net_nodes:
        key = (ref, pin)
        if key not in padmap:
            missing.append(key)
        elif padmap[key] != net_name:
            mismatched.append((key, net_name, padmap[key]))
    if missing:
        raise RuntimeError(f"Pads inexistentes en la PCB: {missing[:5]}")
    if mismatched:
        raise RuntimeError(f"Nets que no coinciden: {mismatched[:5]}")

    print(
        f"{os.path.basename(net_path)}: "
        f"{len(components)} componentes, {len(nets)} nets, "
        f"{node_count} nodos · PCB {base} OK"
    )


for name in ["timecode-box-main", "timecode-box-bnc-active"]:
    validate(
        os.path.join(ROOT, "netlist", name + ".net"),
        os.path.join(ROOT, "netlist", name + ".csv"),
    )
