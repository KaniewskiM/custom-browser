import re
import os
import sys

session_file = os.path.join(os.path.dirname(__file__), 'session.bak')
if not os.path.exists(session_file):
    print("No session file")
    sys.exit(0)

data = open(session_file, 'rb').read()
urls = re.findall(rb'https?://[a-zA-Z0-9\-\._~:/?#\[\]@!$&\'()*+,;=%]+', data)

filtered = []
seen = set()

# Ignore asset/tracker URLs
ignore = [
    'googlevideo.com', 'doubleclick', 'google-analytics', 'gstatic.com',
    'googleapis.com', 'google.com/search', 'google.com/complete',
    'ytimg.com', 'ggpht.com', 'accounts.google.com'
]

for raw in urls:
    try:
        u = raw.decode('utf-8')
    except UnicodeDecodeError:
        continue
        
    if any(ig in u for ig in ignore):
        continue
    if len(u) > 180 or len(u) < 12:
        continue
    if u in seen:
        continue
    seen.add(u)
    filtered.append(u)

print(f"Total candidate tabs: {len(filtered)}")
for u in filtered[:12]:
    print(" -", u)
