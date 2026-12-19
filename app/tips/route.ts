import QRCode from 'qrcode';
import { browserLocale, isLocale } from '../../lib/locale';
import { escapeAttribute as escape } from '../../lib/site';

const networks = [
  ['monero', 'Monero · XMR', 'TIP_MONERO_ADDRESS'],
  ['bitcoin', 'Bitcoin · BTC', 'TIP_BITCOIN_ADDRESS'],
  ['ethereum', 'Ethereum · ETH', 'TIP_ETHEREUM_ADDRESS'],
  ['polygon', 'Polygon PoS · POL', 'TIP_POLYGON_ADDRESS'],
  ['zcash', 'Zcash · ZEC', 'TIP_ZCASH_ADDRESS'],
  ['stx', 'Stacks · STX', 'TIP_STX_ADDRESS'],
] as const;

const paypalAction = 'https://www.paypal.com/cgi-bin/webscr';
const styles = `
*{box-sizing:border-box}body{margin:0;background:#10130e;color:#f5f6ed;font:18px/1.5 system-ui,Arial,sans-serif}
main{max-width:980px;margin:auto;padding:5vh 5vw}header{margin-bottom:2em}h1{font-size:2.6em;line-height:1.05;letter-spacing:-.04em;margin:.7em 0}
a{color:#d5fb75}article{display:inline-block;vertical-align:top;width:48%;min-width:0;background:#1c2119;border:1px solid #474f40;border-radius:20px;padding:24px;margin:0 1% 1em 0}
h2{margin:0 0 .7em}label,output{display:block}input,select,button{display:block;width:100%;margin:.4em 0 1em;padding:.7em;border-radius:8px;font:inherit}
button,nav a{background:#d5fb75;color:#161c10;font-weight:bold;border:0;cursor:pointer}nav a{display:inline-block;padding:.45em .8em;border-radius:8px;margin:.2em;text-decoration:none}
nav a[aria-current]{background:white}a:focus,button:focus,input:focus,select:focus{outline:4px solid #ffbd52;outline-offset:3px}
output{overflow-wrap:anywhere;word-break:break-all;font-family:monospace}.qr{max-width:32vh;min-width:160px;margin:1em auto}.qr svg{display:block;width:100%;height:auto}.tv{text-align:center}.tv .qr{max-width:52vh}
@media(max-width:700px){article{width:100%}main{padding:24px 16px}h1{font-size:2.1em}}
`;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const lang = params.get('lang');
  const locale = isLocale(lang) ? lang : browserLocale(request.headers.get('accept-language'));
  const t = (it: string, en: string) => locale === 'it' ? it : en;
  const tv = params.get('tv') === '1';
  const nonce = request.headers.get('x-nonce') || '';
  const remote = tv && /^[A-Za-z0-9+/]{22}==$/.test(nonce) ? `<script nonce="${nonce}">
    (function(){
      var links=document.querySelectorAll('main a');
      (document.querySelector('[aria-current]')||links[0]).focus();
      document.addEventListener('keydown',function(e){
        var k=e.keyCode,i=Array.prototype.indexOf.call(links,document.activeElement);
        if(k===27||k===8||k===461||k===10009||k===4){
          e.preventDefault();links[0].click();
        }else if(k>=37&&k<=40){
          e.preventDefault();
          links[(i+(k===37||k===38?-1:1)+links.length)%links.length].focus();
        }
      });
    })();
  </script>` : '';
  const email = process.env.TIP_PAYPAL_EMAIL?.trim();
  const paypal = email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
  const crypto = networks.flatMap(([id, label, variable]) => {
    const address = process.env[variable]?.trim();
    return address && /^[A-Za-z0-9]{1,2048}$/.test(address) ? [{ id, label, payload: address }] : [];
  });
  const paypalParams = new URLSearchParams({ cmd: '_donations', business: paypal, currency_code: 'EUR', item_name: 'Baronize' });
  const methods = tv && paypal
    ? [{ id: 'paypal', label: 'PayPal', payload: paypalAction + '?' + paypalParams }, ...crypto]
    : crypto;
  const selected = methods.find(method => method.id === params.get('method')) ?? methods[0];
  const title = t('Offrimi un caffè', 'Buy me a coffee');
  const svg = selected ? await QRCode.toString(selected.payload, {
    type: 'svg', margin: 4, errorCorrectionLevel: 'L',
  }) : '';
  const qr = svg ? '<div class="qr">' + svg + '</div>' : '';
  if (tv && params.get('panel') === '1') {
    return Response.json({
      methods: methods.map(({id,label}) => ({id,label})),
      selected: selected?.id,
      svg,
    }, {headers: {'Cache-Control':'private, no-store'}});
  }
  const home = tv ? '/legacy?lang=' + locale : '/' + locale;
  let content = '';
  if (tv && selected) {
    content = `<nav aria-label="${t('Metodo di pagamento','Payment method')}">${methods.map(method =>
      `<a href="?tv=1&amp;lang=${locale}&amp;method=${method.id}"${method.id === selected.id ? ' aria-current="true"' : ''}>${method.label}</a>`
    ).join('')}</nav>${qr}`;
  }
  if (!tv && paypal) {
    content += `<article><h2>PayPal</h2><form method="post" action="${paypalAction}">
      ${Array.from(paypalParams, ([name,value]) => `<input type="hidden" name="${name}" value="${escape(value)}">`).join('')}
      <label>${t('Importo in euro','Amount in euros')}<input type="number" inputmode="decimal" name="amount" min="0.01" step="0.01" value="3.00" required></label>
      <button>${t('Continua su PayPal','Continue to PayPal')}</button></form></article>`;
  }
  if (!tv && selected) {
    content += `<article><h2>Crypto</h2><form method="get" action="/tips"><input type="hidden" name="lang" value="${locale}">
      <label>${t('Valuta e rete','Currency and network')}<select name="method">${crypto.map(method =>
        `<option value="${method.id}"${method.id === selected.id ? ' selected' : ''}>${method.label}</option>`).join('')}</select></label>
      <button>${t('Mostra indirizzo','Show address')}</button></form>
      <strong>${selected.label} · Mainnet</strong>${qr}<output>${escape(selected.payload)}</output></article>`;
  }
  if (!content) content = `<p>${t('Le mance saranno disponibili a breve.', 'Tips will be available soon.')}</p>`;
  return new Response(`<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${title} | Baronize</title><style>${styles}
    ${tv ? 'html,body{overflow:hidden}main.tv{padding:3vh;width:96%;max-width:none;font-size:2.4vh}main.tv h1{font-size:4vh;margin:1vh}main.tv .qr{width:48vh;min-width:0}main.tv a:focus{background:#ffdc26;color:#111}' : ''}
    </style></head><body><main class="${tv ? 'tv' : ''}">
    <header><a href="${home}">${t('Torna a Baronize','Back to Baronize')}</a><h1>${title}</h1></header>${content}</main>${remote}</body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' } });
}
