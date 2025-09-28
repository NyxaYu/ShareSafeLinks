document.addEventListener('copy', async e => {
    if(!navigator.clipboard) return;

	const data = await navigator.clipboard.readText();

	chrome.runtime.sendMessage({ type: 'clipboard-data', data }, undefined, async response => {
		if(response.result) await navigator.clipboard.writeText(response.result);
	});
});