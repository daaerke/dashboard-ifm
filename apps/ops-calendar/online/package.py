from pathlib import Path
import base64,io,hashlib,tarfile
root=Path(__file__).resolve().parent
import os,re
def configured(key):
    value=os.environ[key]
    if not re.fullmatch('[a-zA-Z0-9_-]{6,80}',value):
        raise ValueError('无效的环境配置 '+key)
    return value
if not os.environ.get('OM_INPUT_DIR'):
    raise SystemExit('仅正式构建可以生成部署包。请配置私有输入目录。')
import subprocess,sys
subprocess.run([sys.executable,str(root/'build_online.py')],check=True)
out=io.BytesIO()
with tarfile.open(fileobj=out,mode='w:xz',preset=9,format=tarfile.USTAR_FORMAT) as tar:
    for f in ['om_router.py','om.html','om.js','boot.js','oa.json','om_oa.py']:
        b=(root/'dist'/f).read_bytes()
        info=tarfile.TarInfo(f)
        info.size=len(b)
        tar.addfile(info,io.BytesIO(b))
blob=out.getvalue()
sha=hashlib.sha256(blob).hexdigest()
script=(root/'install.sh').read_text(encoding='utf8').replace('__CORP_ID__',configured('OM_CORP_ID')).replace('__CLIENT_ID__',configured('OM_CLIENT_ID')).replace('__VERSION__',sha[:12]).replace('__HASH__',sha).replace('__PAYLOAD__',base64.b64encode(blob).decode())
assert len(script.encode())<150000 and '__PAYLOAD__' not in script
(root/'deploy.txt').write_bytes(script.encode())
print(len(script.encode()),sha[:12])
