"""Bundles the whole game into one page, for the browser (play/index.html) and for the Android app.

Run from anywhere: python3 ui/build.py
"""
import base64, os, subprocess

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
subprocess.run("npx -y esbuild@0.25.0 ui/main.ts --bundle --minify --format=iife --target=es2020 --outfile=ui/out/app.js --log-level=warning", shell=True, check=True)
js = open("ui/out/app.js", encoding="utf8").read().replace("</script", "<\\/script")
page = open("ui/page.html", encoding="utf8").read()
for name in ("marcellus", "figtree"):
    page = page.replace("/*%s*/" % name.upper(), base64.b64encode(open("ui/fonts/%s.woff2" % name, "rb").read()).decode())
page = page.replace("/*APP*/", js)
open("ui/out/fragment.html", "w", encoding="utf8").write(page)

head, body = page.split("</style>", 1)
head = "\n".join(line for line in head.split("\n") if not line.startswith('<meta name="claude:'))
full = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<meta name="theme-color" content="#0a1122">\n' + head + "</style>\n</head>\n<body>" + body + "</body>\n</html>\n"
for path in ("play/index.html", "android/app/src/main/assets/index.html"):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w", encoding="utf8").write(full)
print("Built play/index.html, %d KB" % (len(full.encode()) // 1024))
