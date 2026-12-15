interface MockEmailProduct {
  asin: string;
  name: string;
}

function escapeEmailText(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function buildMockAmazonBuyerEmailHtml(
  orderNumber: string,
  products: readonly MockEmailProduct[],
  message: string,
  sellerAddress?: string,
) {
  const productRows = products.map(
    ({ asin, name }, index) =>
      `<tr><td>${index + 1}</td><td>${escapeEmailText(asin)}</td><td>${escapeEmailText(name)}</td></tr>`,
  );

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; background: #e5e5e5; color: #111; font: 16px/1.6 Arial, sans-serif; }
    main { max-width: 900px; margin: 8px auto; background: white; }
    section, footer { padding: 20px; }
    .logo { display: inline-block; font-size: 35px; font-weight: 800; line-height: 1.1; }
    .smile { display: block; width: 60px; height: 14px; margin-left: 10px; border-bottom: 4px solid #f90; border-radius: 0 0 80% 70%; transform: rotate(-6deg); }
    .intro { border-top: 1px solid #111; margin-top: 30px; padding-top: 4px; }
    .order { color: #555; text-align: center; margin: 24px 0; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    th, td { border: 1px solid #777; padding: 12px 10px; text-align: left; overflow-wrap: anywhere; }
    th { background: #e5e5e5; font-weight: 400; }
    .message-title { margin: 24px 0 12px; text-align: center; font-weight: bold; }
    .message { max-width: 640px; margin: 0 auto 16px; padding: 22px; background: #ededed; font-weight: bold; white-space: pre-wrap; overflow-wrap: anywhere; }
    .actions { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
    .mail-action { display: grid; place-items: center; border-radius: 4px; background: #e5e5e5; padding: 14px 8px; color: #0877a9; text-align: center; font-weight: bold; text-decoration: underline; }
    .notice, .legal { color: #555; text-align: center; }
    .feedback { display: table; margin: 24px auto; }
    footer { border-top: 1px solid #777; }
    .legal { font-size: 14px; }
    .address { white-space: pre-line; }
    @media (max-width: 560px) {
      section, footer { padding: 14px; }
      th, td { padding: 7px; font-size: 13px; }
      .message { padding: 16px; }
      .actions { gap: 5px; font-size: 12px; }
    }
  </style>
</head>
<body>
  <main>
    <section>
      <div class="logo">amazon<span class="smile" aria-hidden="true"></span></div>
      <div class="intro">You have received a message.</div>
      <p class="order">Order ID: ${escapeEmailText(orderNumber)}</p>
      <table>
        <colgroup><col style="width: 42px"><col style="width: 25%"><col></colgroup>
        <thead><tr><th scope="col">#</th><th scope="col">ASIN</th><th scope="col">Product Name</th></tr></thead>
        <tbody>${productRows.join("")}</tbody>
      </table>
      <p class="message-title">Message:</p>
      <div class="message">${escapeEmailText(message)}</div>
      <div class="actions">
        <span class="mail-action">View Message</span>
        <span class="mail-action">Resolve Case</span>
        <span class="mail-action">Report questionable activity</span>
      </div>
      <p class="notice">This service is for communication with buyers. Never share your Seller Central login or account information in a message.</p>
      <span class="mail-action feedback">Was this email helpful?</span>
    </section>
    <footer>
      <div class="logo">amazon<span class="smile" aria-hidden="true"></span></div>
      <div class="legal">
        <p>Copyright 2026 Amazon, Inc. or its affiliates. All rights reserved.</p>
        ${sellerAddress ? `<p class="address">${escapeEmailText(sellerAddress)}</p>` : ""}
        <p>Amazon retains messages exchanged through its marketplace and filters messages to help protect buyers and sellers.</p>
      </div>
    </footer>
  </main>
</body>
</html>`;
}

export const amazonOriginalEmailHtml = buildMockAmazonBuyerEmailHtml(
  "403-0498905-3914706",
  [
    {
      asin: "B0CTZL5TGL",
      name: "NEEWER MS150C Luce Video LED RGBWW, Controllo 2,4G/APP, 150W Mini Luci Studio RGB COB Illuminazione Continua Spotlight Portatile Bowens Mount, 2700K-6500K,18000lux/1m CRI97+/TLCI98+ 17 Effetti, RGBCW",
    },
  ],
  "Now it never turns on at all.\nI can not use it so I need to change the whole light.",
  "Amazon EU S.à r.l.\n38 avenue John F. Kennedy\nL-1855 Luxembourg\nLuxembourg Company Registration No.: B-93815\nBusiness Licence Number: 132595\nLuxembourg VAT Reg. No.: LU 19647148",
);
