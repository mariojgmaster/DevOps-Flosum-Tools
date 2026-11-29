chrome.action.onClicked.addListener(async tab => {
  const url = new URL(chrome.runtime.getURL('index.html'));
  if (Number.isInteger(tab.id)) url.searchParams.set('tab', String(tab.id));
  await chrome.windows.create({url: url.href, type:'popup', width:1180,height:820,focused:true});
});
