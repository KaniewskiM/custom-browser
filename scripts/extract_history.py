import sqlite3
import os
import shutil
import json
import sys

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8')

def main():
    chrome_data_dir = os.path.expandvars(r'%LOCALAPPDATA%\Google\Chrome\User Data\Default')
    src = os.path.join(chrome_data_dir, 'History')
    dst = os.path.join(os.path.dirname(__file__), 'temp_history.db')

    if not os.path.exists(src):
        print(json.dumps([]))
        return

    limit = 500
    if len(sys.argv) > 1:
        try:
            limit = int(sys.argv[1])
        except ValueError:
            pass

    try:
        shutil.copy2(src, dst)
        conn = sqlite3.connect(dst)
        c = conn.cursor()
        c.execute('SELECT url, title, last_visit_time FROM urls ORDER BY last_visit_time DESC LIMIT ?', (limit,))
        rows = c.fetchall()
        conn.close()

        result = []
        for r in rows:
            if r[0]:
                result.append({'url': r[0], 'title': r[1] or r[0]})

        print(json.dumps(result, ensure_ascii=False))
    except Exception as e:
        sys.stderr.write(f'Error reading history: {e}\n')
        print(json.dumps([]))
    finally:
        if os.path.exists(dst):
            try:
                os.remove(dst)
            except OSError:
                pass

if __name__ == '__main__':
    main()
