#!/bin/sh
# Download the newest registry reports into a cache folder (not committed: the reports are copyright of their registries;
# only the extracted numbers, with citations, are committed in src/registry/data.json). Update URLs as new reports appear.
set -e
C=${1:?cache dir}; mkdir -p "$C"; cd "$C"
UA="Mozilla/5.0"
curl -sL -A "$UA" -o aoa_sh.pdf "https://registry.aoa.org.au/documents/94252138-1a14-4524-a75a-ad8a961cfa21/2026%20Shoulder%20Replacement%20in%20Australia%20Supplementary%20Report-1.pdf"
curl -sL -A "$UA" -o njr_sh.pdf "https://reports.njrcentre.org.uk/Portals/0/PDFdownloads/NJR%2023rd%20Annual%20Report%202026_Shoulders.pdf"
curl -sL -A "$UA" -o nz.pdf "https://www.nzoa.org.nz/sites/default/files/NZJR%2026%20Year%20Report_Jan%201999%20to%20Dec%202024_0.pdf"
