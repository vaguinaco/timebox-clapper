"""Exporta/importa la sesión Specctra de la PCB principal."""
import os
import sys
import pcbnew

ROOT = os.path.dirname(os.path.abspath(__file__))
PCB = os.path.join(ROOT, "pcb", "timecode-box-main.kicad_pcb")
DSN = os.path.join(ROOT, "pcb", "timecode-box-main.dsn")
SES = os.path.join(ROOT, "pcb", "timecode-box-main.ses")


def main():
    if len(sys.argv) != 2 or sys.argv[1] not in ("export", "import"):
        print("Uso: route_main.py export|import")
        raise SystemExit(2)
    action = sys.argv[1]
    board = pcbnew.LoadBoard(PCB)
    if action == "export":
        ok = pcbnew.ExportSpecctraDSN(board, DSN)
        print("DSN exportado" if ok else "ERROR exportando DSN", DSN)
    else:
        ok = pcbnew.ImportSpecctraSES(board, SES)
        if ok:
            pcbnew.SaveBoard(PCB, board)
        print("SES importado" if ok else "ERROR importando SES", PCB)


if __name__ == "__main__":
    main()
