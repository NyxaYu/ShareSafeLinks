import { FilteringContext } from "./Ublock-Origin/js/filtering-context.js";
import { listToCompiled } from "./Ublock-Origin/listToCompiled.js";
import { CompiledListReader } from "./Ublock-Origin/js/static-filtering-io.js";
import staticNetFilteringEngine from './Ublock-Origin/js/static-net-filtering.js';

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

/** @type {staticNetFilteringEngine | null} */
let snfe;

function orphanizeString(s) {
    return JSON.parse(JSON.stringify(s));
}

const parseExpires = s => {
    const matches = s.match(/(\d+)\s*([wdhm]?)/i);
    if ( matches === null ) { return; }
    let updateAfter = parseInt(matches[1], 10);
    if ( updateAfter === 0 ) { return; }
    if ( matches[2] === 'w' ) {
        updateAfter *= 7 * 24;
    } else if ( matches[2] === 'h' ) {
        updateAfter = Math.max(updateAfter, 4) / 24;
    } else if ( matches[2] === 'm' ) {
        updateAfter = Math.max(updateAfter, 240) / 1440;
    }
    return updateAfter;
};

export function extractMetadataFromList(content, fields) {
    const out = {};
    const head = content.slice(0, 1024);
    for (let field of fields) {
        field = field.replace(/\s+/g, '-');
        const re = new RegExp(`^(?:! *|# +)${field.replace(/-/g, '(?: +|-)')}: *(.+)$`, 'im');
        const match = re.exec(head);
        let value = match && match[1].trim() || undefined;
        if (value !== undefined && value.startsWith('%')) {
            value = undefined;
        }
        field = field.toLowerCase().replace(
            /-[a-z]/g, s => s.charAt(1).toUpperCase()
        );
        out[field] = value && orphanizeString(value);
    }
    // Pre-process known fields
    if (out.lastModified) {
        out.lastModified = (new Date(out.lastModified)).getTime() || 0;
    }
    if (out.expires) {
        out.expires = parseExpires(out.expires);
    }
    if (out.diffExpires) {
        out.diffExpires = parseExpires(out.diffExpires);
    }
    return out;
}

export async function loadSNFE() {
    const config = await chrome.storage.local.get([ 'compiled', 'expires' ]);

    if(!config.compiled || (config.expires && Date.now().valueOf() > config.expires)) {
        let data;

         try{
            data = await (await fetch('https://filters.adtidy.org/extension/ublock/filters/17.txt')).text();
        } catch {
            if(!config.compiled) data = await (await fetch('./resources/adguard.txt')).text();
        }

        if(data) {
            const metadata = extractMetadataFromList(data, [ 'Expires' ]);
            const ruleset = await listToCompiled(data);
            const expires = Date.now().valueOf() + (MS_PER_DAY * (metadata.expires || 7));

            config.compiled = ruleset;
            config.expires = expires;

            await chrome.storage.local.set({ compiled: ruleset, expires });
        }
    }

    snfe = staticNetFilteringEngine;

    const reader = new CompiledListReader(config.compiled);
    snfe.fromCompiled(reader);
    snfe.freeze();
}

export async function checkURL(url) {
    if(!snfe) await loadSNFE();

    const filterContext = new FilteringContext().setURL(url);
    snfe.filterQuery(filterContext, []);

    return filterContext.redirectURL || null;
}