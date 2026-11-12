import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: 'shop',
    name: 'ShopProductList',
    component: () => import('./views/ShopProductListView.vue'),
    meta: {
      title: '商品目錄',
      description: '瀏覽 Shop 商品、分類與規格價格。',
    },
  },
  {
    path: 'shop/cart',
    name: 'ShopCart',
    component: () => import('./views/ShopCartView.vue'),
    meta: { title: '購物車' },
  },
  {
    path: 'shop/checkout',
    name: 'ShopCheckout',
    component: () => import('./views/ShopCheckoutView.vue'),
    meta: { title: '結帳', requiresAuth: true },
  },
  {
    path: 'shop/orders',
    name: 'ShopOrderList',
    component: () => import('./views/ShopOrderListView.vue'),
    meta: { title: '我的訂單', requiresAuth: true, hideFromGuestMenu: true },
  },
  {
    path: 'shop/orders/:orderNumber',
    name: 'ShopOrderDetail',
    component: () => import('./views/ShopOrderDetailView.vue'),
    meta: { title: '訂單詳情', requiresAuth: true },
  },
  {
    path: 'shop/products/:id',
    name: 'ShopProductDetail',
    component: () => import('./views/ShopProductDetailView.vue'),
    meta: { title: '商品詳情' },
  },
]

export default routes
