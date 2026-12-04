# Converts import_docs xls/xlsx/pdf to TSV/text (run inside python:3.12-slim with: pip install xlrd openpyxl pdfplumber). Mounts: /docs (ro), /out.
import os, sys, glob
import xlrd, openpyxl, pdfplumber
src="/docs"; out="/out"
summary=[]
def clean(v):
    if v is None: return ""
    if isinstance(v,float) and v==int(v): return str(int(v))
    return str(v).replace("\n"," ⏎ ").replace("\t"," ").strip()
for p in sorted(glob.glob(src+"/**/*",recursive=True)):
    if os.path.isdir(p): continue
    rel=os.path.relpath(p,src); base=rel.replace("/","__")
    try:
        if p.endswith(".xls"):
            wb=xlrd.open_workbook(p)
            for i,sh in enumerate(wb.sheets()):
                fn=f"{out}/{base}__S{i}_{sh.name.replace('/','_')}.tsv"
                with open(fn,"w") as f:
                    for r in range(sh.nrows):
                        row=[clean(sh.cell_value(r,c)) for c in range(sh.ncols)]
                        if any(row): f.write(f"{r+1}\t"+"\t".join(row)+"\n")
                summary.append((rel,sh.name,sh.nrows,sh.ncols))
        elif p.endswith(".xlsx"):
            wb=openpyxl.load_workbook(p,data_only=True,read_only=True)
            for i,sh in enumerate(wb.worksheets):
                fn=f"{out}/{base}__S{i}_{sh.title.replace('/','_')}.tsv"
                n=0
                with open(fn,"w") as f:
                    for r,row in enumerate(sh.iter_rows(values_only=True),1):
                        row=[clean(v) for v in row]
                        if any(row): f.write(f"{r}\t"+"\t".join(row)+"\n"); n=r
                summary.append((rel,sh.title,n,sh.max_column))
        elif p.endswith(".pdf"):
            with pdfplumber.open(p) as pdf, open(f"{out}/{base}.txt","w") as f:
                for i,pg in enumerate(pdf.pages,1):
                    f.write(f"\n=== PAGE {i} ===\n"+(pg.extract_text() or "")+"\n")
                summary.append((rel,"pdf",len(pdf.pages),0))
    except Exception as e:
        summary.append((rel,"ERROR",str(e)[:100],0))
for s in summary: print(*s,sep=" | ")
