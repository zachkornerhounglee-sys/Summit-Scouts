# Builds tests/site: a throwaway TEST COPY of the game (dev mode, no dist) with the anti-tamper boot gate switched off,
# because the game (correctly) refuses to run under automation. Never ship tests/site.
import os, shutil
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); SITE = os.path.join(HERE, 'site')
shutil.rmtree(SITE, ignore_errors=True); os.makedirs(SITE)
shutil.copy(os.path.join(ROOT, 'index.html'), SITE); shutil.copytree(os.path.join(ROOT, 'src'), os.path.join(SITE, 'src'))
p = os.path.join(SITE, 'src', 'ban.js'); s = open(p).read()
assert 'function gate(start){' in s
open(p, 'w').write(s.replace('function gate(start){', 'function gate(start){start();return;', 1))
print('test site built in', SITE)
