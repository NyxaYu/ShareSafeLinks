import * as sfp from './js/static-filtering-parser.js';

import { CompiledListWriter } from './js/static-filtering-io.js';
import { LineIterator } from "./js/text-utils.js";

import staticNetFilteringEngine from './js/static-net-filtering.js';

export function listToCompiled(data) {
	const context = {};

	const writer = new CompiledListWriter();
	const lineIter = new LineIterator(sfp.utils.preparser.prune(data, []));
	const parser = new sfp.AstFilterParser({
		nativeCssHas: false,
		badTypes: [sfp.NODE_TYPE_NET_OPTION_NAME_REDIRECTRULE],
		trustedSource: true,
	});
	const compiler = staticNetFilteringEngine.createCompiler();

	writer.properties.set('name', 'Adguard');
	compiler.start(writer);

	while (lineIter.eot() === false) {
		let line = lineIter.next();
		while (line.endsWith(' \\')) {
			if (lineIter.peek(4) !== '    ') { break; }
			line = line.slice(0, -2).trim() + lineIter.next().trim();
		}

		parser.parse(line);

		if (parser.isComment()) continue;
		if (parser.isFilter() === false) { continue; }
		if (parser.hasError()) {
			if (parser.astError === sfp.AST_ERROR_OPTION_EXCLUDED) {
				context.invalid.add(`Incompatible with DNR: ${line}`);
			} else {
				context.invalid.add(`Rejected filter: ${line}`);
			}
			continue;
		}

		if (parser.isExtendedFilter()) continue;
		if (parser.isNetworkFilter() === false) { continue; }

		if (compiler.compile(parser, writer)) { continue; }

		if (compiler.error !== undefined) {
			context.invalid.add(compiler.error);
		}
	}

	compiler.finish(writer);
	parser.finish();

	const compiledContent = `${60}\n` + writer.toString();
	return compiledContent;
}