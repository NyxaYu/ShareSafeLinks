import { checkURL } from './utils.js';

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    (async () => {
        if (message.type == 'clipboard-data') {
			console.log('Service worker received:', message.data);

			const urls = message.data.match(/(https?:\/\/(?:www\.|(?!www))[a-zA-Z0-9][a-zA-Z0-9-]+[a-zA-Z0-9]\.[^\s]{2,}|www\.[a-zA-Z0-9][a-zA-Z0-9-]+[a-zA-Z0-9]\.[^\s]{2,}|https?:\/\/(?:www\.|(?!www))[a-zA-Z0-9]+\.[^\s]{2,}|www\.[a-zA-Z0-9]+\.[^\s]{2,})/g)
			if(urls.length === 0) return sendResponse({ result: null });

			console.log('Found URLs:', urls);

			let newData = message.data;
			for(const url of urls) {
				const result = await checkURL(url);
				console.log('URL:', url, '->', result);
				if(result) newData = newData.replace(url, result);
			}

			console.log('Transformed to:', newData);

			if(newData === message.data) return sendResponse({ result: null });
			return sendResponse({ result: newData });
		}
    })();

    return true;
});