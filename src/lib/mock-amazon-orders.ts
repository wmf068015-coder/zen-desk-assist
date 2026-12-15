interface MockAmazonProduct {
  name: string;
  imageUrl: string;
  asin: string;
  url: string;
}

interface MockAmazonOrder {
  orderNumber: string;
  orderDate: string;
  quantity: number;
  amount: number;
  currency: string;
  site: string;
  status: string;
  products: MockAmazonProduct[];
}

const products = {
  ms150c: {
    name: "NEEWER MS150C 150W RGB 视频灯",
    imageUrl: "/mock-products/ms150c.jpg",
    asin: "B0CTZL5TGL",
    url: "https://eu.neewer.com/it/products/neewer-ms150c-150w-mini-rgb-led-video-light-66604540",
  },
  tp74: {
    name: "NEEWER TP74 74 英寸液压云台三脚架",
    imageUrl: "/mock-products/tp74.jpg",
    asin: "B0BS5VQDYG",
    url: "https://neewer.com/products/neewer-tp74-74-pro-video-tripod-with-fluid-head-66602212",
  },
  rgb62: {
    name: "NEEWER RGB62 磁吸 RGB 补光灯",
    imageUrl: "/mock-products/rgb62.jpg",
    asin: "B0C85X5KW1",
    url: "https://neewer.com/products/neewer-rgb62-magnetic-rgb-video-light-66603000",
  },
  gm28: {
    name: "NEEWER GM28 全景球形云台",
    imageUrl: "/mock-products/gm28.jpg",
    asin: "B0B3RPT1HN",
    url: "https://neewer.com/products/neewer-tripod-head-360-rotating-panoramic-ball-head-66601702",
  },
  f700: {
    name: "NEEWER F700 7 英寸触屏监视器",
    imageUrl: "/mock-products/f700.jpg",
    asin: "B0DJY3JJZV",
    url: "https://neewer.com/products/neewer-f700-7-camera-field-touch-screen-monitor-66605230",
  },
  qs120: {
    name: "NEEWER QS-120 快装板与夹座",
    imageUrl: "/mock-products/qs120.jpg",
    asin: "B0B3J6VCBS",
    url: "https://neewer.com/products/eewer-quick-release-plate-with-clamp-adapter-set-120mm-qr-plate-with-clamp-3-8-1-4-screw-bubble-level-3-8-to-1-4-screw-adapter-66600930",
  },
} satisfies Record<string, MockAmazonProduct>;

const mockAmazonOrders: MockAmazonOrder[] = [
  {
    orderNumber: "403-0498905-3914706",
    orderDate: "2026-09-01",
    quantity: 1,
    amount: 159.99,
    currency: "EUR",
    site: "Amazon.it",
    status: "已送达",
    products: [products.ms150c],
  },
  {
    orderNumber: "999-0000000-0000001",
    orderDate: "2026-09-08",
    quantity: 2,
    amount: 89.98,
    currency: "USD",
    site: "Amazon.com",
    status: "运输中",
    products: [products.tp74],
  },
  {
    orderNumber: "999-0000000-0000002",
    orderDate: "2026-11-20",
    quantity: 1,
    amount: 69.99,
    currency: "USD",
    site: "Amazon.com",
    status: "退款处理中",
    products: [products.rgb62],
  },
  {
    orderNumber: "999-0000000-0000003",
    orderDate: "2026-12-08",
    quantity: 1,
    amount: 34.99,
    currency: "USD",
    site: "Amazon.com",
    status: "已送达",
    products: [products.gm28],
  },
  {
    orderNumber: "999-0000000-0000004",
    orderDate: "2026-11-24",
    quantity: 1,
    amount: 229.99,
    currency: "EUR",
    site: "Amazon.it",
    status: "已送达",
    products: [products.ms150c],
  },
  {
    orderNumber: "999-0000000-0000005",
    orderDate: "2026-11-12",
    quantity: 1,
    amount: 159.99,
    currency: "USD",
    site: "Amazon.com",
    status: "已送达",
    products: [products.tp74],
  },
  {
    orderNumber: "999-0000000-0000006",
    orderDate: "2026-12-05",
    quantity: 2,
    amount: 252.98,
    currency: "USD",
    site: "Amazon.com",
    status: "已送达",
    products: [products.f700, products.qs120],
  },
  {
    orderNumber: "999-0000000-0000007",
    orderDate: "2026-12-06",
    quantity: 1,
    amount: 219.99,
    currency: "EUR",
    site: "Amazon.it",
    status: "已送达",
    products: [products.ms150c],
  },
  {
    orderNumber: "999-0000000-0000008",
    orderDate: "2026-12-09",
    quantity: 1,
    amount: 219.99,
    currency: "USD",
    site: "Amazon.com",
    status: "已送达",
    products: [products.f700],
  },
  {
    orderNumber: "999-0000000-0000009",
    orderDate: "2026-12-07",
    quantity: 1,
    amount: 39.99,
    currency: "USD",
    site: "Amazon.com",
    status: "已送达",
    products: [products.rgb62],
  },
  {
    orderNumber: "999-0000000-0000010",
    orderDate: "2026-12-02",
    quantity: 1,
    amount: 32.99,
    currency: "USD",
    site: "Amazon.com",
    status: "已送达",
    products: [products.qs120],
  },
  {
    orderNumber: "999-0000000-0000011",
    orderDate: "2026-11-28",
    quantity: 1,
    amount: 209.99,
    currency: "USD",
    site: "Amazon.com",
    status: "已送达",
    products: [products.f700],
  },
  {
    orderNumber: "999-0000000-0000012",
    orderDate: "2026-11-22",
    quantity: 1,
    amount: 32.99,
    currency: "USD",
    site: "Amazon.com",
    status: "已换货",
    products: [products.qs120],
  },
  {
    orderNumber: "999-0000000-0000013",
    orderDate: "2026-12-05",
    quantity: 1,
    amount: 229.99,
    currency: "EUR",
    site: "Amazon.fr",
    status: "已送达",
    products: [products.ms150c],
  },
  {
    orderNumber: "999-0000000-0000014",
    orderDate: "2026-12-06",
    quantity: 1,
    amount: 199.99,
    currency: "USD",
    site: "Amazon.com",
    status: "已送达",
    products: [products.f700],
  },
  {
    orderNumber: "999-0000000-0000015",
    orderDate: "2026-11-30",
    quantity: 1,
    amount: 39.99,
    currency: "USD",
    site: "Amazon.com",
    status: "退款处理中",
    products: [products.rgb62],
  },
];

export function findMockAmazonOrder(orderNumber: string) {
  return mockAmazonOrders.find((order) => order.orderNumber === orderNumber);
}
