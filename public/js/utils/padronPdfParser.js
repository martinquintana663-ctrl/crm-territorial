/* CLIENT-SIDE PDF PADRÓN PARSER (Junta Electoral / Padrón Definitivo) */

const PDFJS_CDN_URL = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.min.mjs';
const PDFJS_WORKER_URL = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.worker.min.mjs';

let pdfjsLibPromise = null;

async function getPdfJs() {
    if (!pdfjsLibPromise) {
        pdfjsLibPromise = import(PDFJS_CDN_URL).then(lib => {
            lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
            return lib;
        });
    }
    return pdfjsLibPromise;
}

/**
 * Group PDF text items into horizontal lines sorted top-to-bottom, left-to-right.
 */
function groupItemsIntoLines(items, yTolerance = 3.5) {
    if (!items || items.length === 0) return [];

    const sorted = [...items].sort((a, b) => {
        const yDiff = b.y - a.y;
        if (Math.abs(yDiff) > yTolerance) return yDiff;
        return a.x - b.x;
    });

    const lines = [];
    let currentLine = null;

    for (const item of sorted) {
        const text = item.str;
        if (!text || text.trim() === '') continue;

        if (!currentLine || Math.abs(currentLine.y - item.y) > yTolerance) {
            currentLine = { y: item.y, items: [item] };
            lines.push(currentLine);
        } else {
            currentLine.items.push(item);
        }
    }

    return lines.map(line => {
        line.items.sort((a, b) => a.x - b.x);
        const text = line.items.map(i => i.str).join(' ').replace(/\s+/g, ' ').trim();
        return { y: line.y, text, items: line.items };
    }).filter(l => l.text !== '');
}

/**
 * Extract page-level metadata (circuito, mesa, escuela, escuela_direccion) from header lines.
 * Expects lines from the right-hand metadata box when available so left-side titles don't collide.
 */
function extractPageMetadata(headerLines, prevMeta) {
    let circuito = prevMeta.circuito || '';
    let mesa = prevMeta.mesa || '';
    let escuela = prevMeta.escuela || '';
    let escuelaDireccion = prevMeta.escuelaDireccion || '';

    const candidateSchoolLines = [];

    for (const line of headerLines) {
        const t = line.text;

        // Handle "CIRCUITO : 0080 MESA : 2219" or "0080 2171"
        const explicitCircuito = t.match(/CIRCUITO\s*:\s*(\d{3,5})/i);
        const explicitMesa = t.match(/MESA\s*:\s*(\d{3,5})/i);
        if (explicitCircuito) circuito = explicitCircuito[1];
        if (explicitMesa) mesa = explicitMesa[1];
        if (explicitCircuito || explicitMesa) {
            continue;
        }

        const cmMatch = t.match(/\b(\d{3,5})\s+(\d{3,5})\b/);
        if (cmMatch && !/OCTUBRE|NOVIEMBRE|DICIEMBRE|ENERO|FEBRERO|MARZO|ABRIL|MAYO|JUNIO|JULIO|AGOSTO|SEPTIEMBRE|202\d/i.test(t)) {
            circuito = cmMatch[1];
            mesa = cmMatch[2];
            continue;
        }

        if (/^E?LECCION\b/i.test(t) || /PADRON\s+DEFINITIVO/i.test(t) || /JUNTA\s+ELECTORAL/i.test(t)) {
            continue;
        }
        if (/^Municipio\b/i.test(t) || /^APELLIDO\s+Y\s+NOMBRE/i.test(t)) {
            break;
        }

        candidateSchoolLines.push(t);
    }

    if (candidateSchoolLines.length > 0) {
        escuela = candidateSchoolLines[0];
        escuelaDireccion = candidateSchoolLines[1] || '';
    }

    return { circuito, mesa, escuela, escuelaDireccion };
}

/**
 * Parse elector rows from a single column's lines.
 */
function parseColumnLines(lines, meta) {
    const records = [];
    let current = null;

    const flush = () => {
        if (!current) return;
        let payload = current.raw
            .replace(/[øº]/g, '°')
            .replace(/B°(?=[A-ZÁÉÍÓÚÑ])/gi, 'B° ')
            .replace(/\s+/g, ' ')
            .replace(/;/g, ',')
            .trim();

        let sexo = current.sexo || '';
        if (!sexo) {
            const trailingSexo = payload.match(/\s+([FMX])$/i);
            if (trailingSexo) {
                sexo = trailingSexo[1].toUpperCase();
                payload = payload.slice(0, trailingSexo.index).trim();
            }
        }

        const safeCircuito = (meta.circuito || '').replace(/;/g, '').trim();
        const safeMesa = (meta.mesa || '').replace(/;/g, '').trim();
        const escuelaFull = meta.escuelaDireccion
            ? `${meta.escuela}, ${meta.escuelaDireccion}`
            : (meta.escuela || '');
        const safeEscuela = escuelaFull.replace(/;/g, ',').trim();

        records.push(`${safeCircuito};${safeMesa};${safeEscuela};${current.dni};${sexo};${payload}`);
        current = null;
    };

    for (const line of lines) {
        const t = line.text;

        if (/^(Hoja|Página|Pagina)\s+\d+/i.test(t) || /Hoja\s+Nro:/i.test(t) || /ENTRE\s+CALLE:/i.test(t) || /^Total\s+de\s+electores/i.test(t)) {
            continue;
        }

        // Elector row starts with optional order number + 7-8 digit DNI + optional Sexo (F/M/X) + Name, Address
        const match = t.match(/^(?:\d{1,3}\s+)?(\d{7,8})\s+(?:([FMX])\s+)?(.+)$/i);
        if (match) {
            flush();
            current = {
                dni: match[1],
                sexo: match[2] ? match[2].toUpperCase() : '',
                raw: match[3]
            };
        } else if (current) {
            current.raw += ' ' + t;
        }
    }

    flush();
    return records;
}

/**
 * Parse a Padrón Electoral PDF file into { header, rows } compatible with ImportarPadronController.
 */
export async function parsePadronPdf(file, onProgress = null) {
    const pdfjsLib = await getPdfJs();
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;

    const allRows = [];
    let currentMeta = { circuito: '', mesa: '', escuela: '', escuelaDireccion: '' };

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        if (onProgress) {
            onProgress(pageNum, pdf.numPages);
        }

        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale: 1.0 });
        const textContent = await page.getTextContent();

        const items = textContent.items.map(item => ({
            str: item.str,
            x: item.transform[4],
            y: item.transform[5]
        })).filter(i => i.str && i.str.trim() !== '');

        const allLines = groupItemsIntoLines(items);

        // Locate the table header line ("APELLIDO Y NOMBRE, DOMICILIO")
        const tableHeaderIdx = allLines.findIndex(l => /APELLIDO\s+Y\s+NOMBRE/i.test(l.text));
        const tableHeaderY = tableHeaderIdx >= 0 ? allLines[tableHeaderIdx].y : viewport.height * 0.78;

        // Isolate the right-hand metadata box (x >= 75% of page width) so left-side titles never merge with school name
        const headerItems = items.filter(i => i.y > tableHeaderY + 2);
        const rightBoxItems = headerItems.filter(i => i.x >= viewport.width * 0.75);
        const headerLines = rightBoxItems.length > 0
            ? groupItemsIntoLines(rightBoxItems)
            : (tableHeaderIdx >= 0 ? allLines.slice(0, tableHeaderIdx) : allLines.filter(l => l.y > viewport.height * 0.8));

        currentMeta = extractPageMetadata(headerLines, currentMeta);

        // Determine exact column split X using the 2nd "VOTO" header if present, otherwise midpoint 50%
        let splitX = viewport.width * 0.5;
        if (tableHeaderIdx >= 0) {
            const votoHeaders = allLines[tableHeaderIdx].items
                .filter(i => /\bVOTO\b/i.test(i.str))
                .sort((a, b) => a.x - b.x);
            if (votoHeaders.length >= 2) {
                splitX = votoHeaders[1].x - 4;
            }
        }

        const bodyItems = items.filter(i => i.y < tableHeaderY - 4);
        const leftItems = bodyItems.filter(i => i.x < splitX);
        const rightItems = bodyItems.filter(i => i.x >= splitX);

        const leftLines = groupItemsIntoLines(leftItems);
        const rightLines = groupItemsIntoLines(rightItems);

        allRows.push(...parseColumnLines(leftLines, currentMeta));
        allRows.push(...parseColumnLines(rightLines, currentMeta));
    }

    return {
        header: 'circuito;mesa;escuela;dni;sexo;apellido_y_nombre_domicilio',
        rows: allRows,
        pages: pdf.numPages
    };
}
