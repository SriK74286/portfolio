# -*- coding: utf-8 -*-
"""Build the minified site assets.

    python tools/build_assets.py

Sources (edit these):
    assets/css/fonts.css, tokens.css, styles.css   -> assets/css/site.min.css (one bundle)
    assets/js/main.js                              -> assets/js/main.min.js
    assets/js/dots.js                              -> assets/js/dots.min.js

The pages load only the .min files. Requires: pip install rjsmin rcssmin
"""
import os

import rcssmin
import rjsmin

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

CSS_SOURCES = ['assets/css/fonts.css', 'assets/css/tokens.css', 'assets/css/styles.css']
CSS_OUT = 'assets/css/site.min.css'
JS_TARGETS = [('assets/js/main.js', 'assets/js/main.min.js'),
              ('assets/js/dots.js', 'assets/js/dots.min.js')]


def read(rel):
    with open(os.path.join(ROOT, rel), encoding='utf-8') as fh:
        return fh.read()


def write(rel, text):
    path = os.path.join(ROOT, rel)
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)
    print('%-28s %7d bytes' % (rel, os.path.getsize(path)))


def main():
    banner = '/* Srikrishna P - portfolio styles: fonts + tokens + layout. Built from assets/css/*.css by tools/build_assets.py. */\n'
    css = '\n'.join(read(p).strip() for p in CSS_SOURCES)
    write(CSS_OUT, banner + rcssmin.cssmin(css, keep_bang_comments=True) + '\n')
    for src, out in JS_TARGETS:
        write(out, rjsmin.jsmin(read(src), keep_bang_comments=True))


if __name__ == '__main__':
    main()
