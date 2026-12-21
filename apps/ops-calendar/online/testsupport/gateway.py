"""本地测试使用的网关替身。部署包不会包含本文件。"""
import os
if not os.getenv('OM_DATA'):
    raise RuntimeError('测试网关只能在隔离数据库下运行')
BASE="https://files.meddashview.online"
API="https://api.dingtalk.com/v1.0/"
CLIENT=CORP='fixture'
SECRET='fixture-only'
def cookie(name,value,age):
    return ('Set-Cookie',f'{name}={value}; Path=/; Max-Age={age}; HttpOnly; Secure; SameSite=Lax')
def api(*args,**kwargs):
    raise AssertionError('测试不得请求真实钉钉 API')
def app(env,start):
    code,data={'/health':('200 OK',b'meddash-files-v1'),'/auth/start':('302 Found',b''),
               '/session':('401 Unauthorized',b'')}.get(env['PATH_INFO'],('404 Not Found',b''))
    start(code,[])
    return [data]
