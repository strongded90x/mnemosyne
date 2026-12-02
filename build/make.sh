#!/bin/sh
# Assemble Mnemosyne.html from its parts. Run from build/.
cat 00_head.html 01_styles.css 02_mid.html 03_num.js 04_imagery.js 05_srs.js 06_scenes.js 07a_app.js 07b_app.js 08_tail.html > "../Mnemosyne.html"
echo "built ../Mnemosyne.html"
