#!/bin/bash
# 工作日历独立路由，保留附件网关、TLS、原密钥与 SSH 设置。
set -euo pipefail
umask 077
export LC_ALL=C
test "$(id -u)" = 0
cd /etc/meddash
test -s gateway.py && test -s ding
systemctl is-active --quiet meddash-files
test "$(systemctl show -p User --value meddash-files)" = meddashsync
test "$(curl -fsS --max-time 5 http://127.0.0.1:18762/health)" = meddash-files-v1
test "$(curl -sS -o /dev/null -w '%{http_code}' http://127.0.0.1:18762/session)" = 401
drop=/etc/systemd/system/meddash-files.service.d
override="$drop/60-calendar.conf"
if test -f "$override";then grep -q '^# meddash-om-managed$' "$override";fi
version=__VERSION__
dest=/etc/meddash/om-$version
test ! -L "$dest"
install -d -m 755 "$drop" "$dest"
test "$(stat -c %U "$dest")" = root
test ! -f "$dest/prepared" || { echo 'release previously staged'; }
echo '__PAYLOAD__' | base64 -d > "$dest/package.tar.xz"
echo "__HASH__  $dest/package.tar.xz" | sha256sum -c -
tar -xJf "$dest/package.tar.xz" -C "$dest" --no-same-owner
chmod 644 "$dest"/{om_router.py,om.html,om.js,boot.js,oa.json,om_oa.py}
PYTHONPATH="$dest" OM_DATA="$dest/check" /usr/bin/python3 - <<'PY'
import gateway as g,om_router as r
assert g.BASE=='https://files.meddashview.online' and g.CORP=='__CORP_ID__'
assert g.CLIENT=='__CLIENT_ID__'
assert g.app and g.cookie and g.api and g.API
print('preflight ok')
PY
touch "$dest/prepared"
if test -f "$override";then cp -p "$override" "$dest/previous.conf";fi
rollback(){
    echo OM_ROLLBACK
    if test -f "$dest/previous.conf";then cp -p "$dest/previous.conf" "$override";else mv "$override" "$dest/rejected.conf";fi
    systemctl daemon-reload
    systemctl restart meddash-files
    systemctl is-active meddash-files
}
cat > "$dest/calendar.conf" <<UNIT
# meddash-om-managed
[Service]
StateDirectory=meddash-calendar
StateDirectoryMode=0700
ExecStart=
ExecStart=/usr/bin/gunicorn --workers 1 --threads 6 --timeout 90 --bind 127.0.0.1:18762 --pythonpath $dest om_router:app
UNIT
install -m 644 "$dest/calendar.conf" "$override"
trap rollback ERR
systemctl daemon-reload
systemctl restart meddash-files
/usr/bin/python3 - <<'PY'
from urllib.request import urlopen
from urllib.error import HTTPError
import time,json
def get(p):
    try:
        with urlopen('http://127.0.0.1:18762'+p,timeout=2) as r:return r.status,r.read()
    except HTTPError as e:return e.code,b''
for n in range(12):
    try:
        assert get('/health')==(200,b'meddash-files-v1')
        assert get('/session')[0]==401
        assert json.loads(get('/calendar/health')[1])=={'app':'om-1','auth':True}
        assert get('/calendar/state')[0]==401 and get('/calendar/app.js')[0]==401
        assert get('/calendar/')[0]==200
        break
    except Exception:time.sleep(1)
else:raise RuntimeError('OM failed smoke check')
PY
trap - ERR
echo "OM_OK $version files=200 session=401 calendar=200 data=401"
