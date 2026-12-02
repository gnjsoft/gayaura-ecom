import React, { useMemo, useState } from 'react';
import { CheckCircle2, Minus, Plus, ThermometerSnowflake, Trash2, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { OrderRecord, ShippingMethodId, ShippingRegionCode } from '../../types/commerce';
import {
  CURRENCIES,
  SHIPPING_REGIONS,
  calculateShippingQuote,
  formatMoney,
} from '../../utils/commerceEngine';
import { ProductImage } from '../common/ProductImage';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  onViewOrderTrack: (orderId: string) => void;
}

export function CartDrawer({ open, onClose, onViewOrderTrack }: CartDrawerProps) {
  const {
    cart,
    products,
    warehouses,
    currency,
    regionCode,
    setRegionCode,
    updateCartQty,
    removeFromCart,
    placeOrder,
    trackCheckoutStart,
  } = useStore();

  const [shippingMethod, setShippingMethod] = useState<ShippingMethodId>('standard');
  const [step, setStep] = useState<'bag' | 'checkout' | 'confirmed'>('bag');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');

  const enrichedCart = useMemo(() => {
    return cart
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        const variant = product?.variants.find((v) => v.id === item.variantId);
        if (!product || !variant) return null;
        const unitPriceUsd = item.quantity >= 5 ? variant.bulkPriceUsd : variant.priceUsd;
        return { item, product, variant, unitPriceUsd };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [cart, products]);

  const subtotalUsd = enrichedCart.reduce(
    (sum, entry) => sum + entry.unitPriceUsd * entry.item.quantity,
    0
  );
  const totalWeightGrams = enrichedCart.reduce(
    (sum, entry) => sum + entry.variant.weightGrams * entry.item.quantity,
    0
  );

  const shippingQuote = useMemo(
    () =>
      calculateShippingQuote({
        subtotalUsd,
        totalWeightGrams,
        regionCode,
        method: shippingMethod,
      }),
    [subtotalUsd, totalWeightGrams, regionCode, shippingMethod]
  );

  const assignedWarehouse = warehouses.find((w) => w.id === shippingQuote.fulfillmentWarehouseId);

  if (!open) return null;

  const handleClose = () => {
    if (step === 'confirmed') {
      setStep('bag');
      setConfirmedOrder(null);
    }
    setFormError(null);
    onClose();
  };

  const handleProceedCheckout = () => {
    trackCheckoutStart();
    setStep('checkout');
  };

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !customerName.trim() ||
      !customerEmail.trim() ||
      !customerPhone.trim() ||
      !shippingAddress.trim() ||
      !postalCode.trim()
    ) {
      setFormError('Please fill in all recipient, email, phone, address, and postal fields.');
      return;
    }
    if (!customerEmail.includes('@')) {
      setFormError('Please enter a valid email address for automated order notifications.');
      return;
    }

    setFormError(null);
    const created = placeOrder({
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      postalCode,
      regionCode,
      shippingMethod,
    });
    if (created) {
      setConfirmedOrder(created);
      setStep('confirmed');
      setCustomerName('');
      setCustomerEmail('');
      setCustomerPhone('');
      setShippingAddress('');
      setPostalCode('');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag and cross-border checkout"
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-lg bg-white h-full flex flex-col border-l border-zinc-200 shadow-2xl">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-medium text-slate-900">
              {step === 'confirmed'
                ? 'Order Confirmed'
                : step === 'checkout'
                  ? 'Cross-Border Checkout'
                  : 'Shopping Bag'}
            </h2>
            <p className="text-xs text-zinc-500">
              Currency: {CURRENCIES[currency].name} ({currency})
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close shopping bag"
            className="p-1.5 rounded-md text-zinc-500 hover:text-slate-900 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 'confirmed' && confirmedOrder ? (
            <div className="space-y-6">
              <div className="p-5 bg-emerald-50/70 border border-emerald-200 rounded-xl">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Order {confirmedOrder.id} Confirmed — Preparing Shipment
                    </p>
                    <p className="text-xs text-zinc-600 mt-1">
                      Inventory allocated in real time. Automated confirmation notification sent to{' '}
                      <span className="font-medium text-slate-900">
                        {confirmedOrder.customerEmail}
                      </span>
                      .
                    </p>
                  </div>
                </div>
              </div>

              <div className="border border-zinc-200 rounded-xl divide-y divide-zinc-200 text-xs">
                <div className="p-4 flex justify-between">
                  <span className="text-zinc-500">Tracking Number</span>
                  <span className="font-mono font-medium text-slate-900">
                    {confirmedOrder.trackingNumber}
                  </span>
                </div>
                <div className="p-4 flex justify-between">
                  <span className="text-zinc-500">Fulfillment Hub</span>
                  <span className="font-medium text-slate-900">
                    {warehouses.find((w) => w.id === confirmedOrder.warehouseId)?.name ??
                      confirmedOrder.warehouseId}
                  </span>
                </div>
                <div className="p-4 flex justify-between">
                  <span className="text-zinc-500">Destination</span>
                  <span className="font-medium text-slate-900">
                    {SHIPPING_REGIONS[confirmedOrder.regionCode].name} ({confirmedOrder.postalCode})
                  </span>
                </div>
                <div className="p-4 flex justify-between">
                  <span className="text-zinc-500">Landed Total</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {formatMoney(confirmedOrder.totalUsd, currency)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  const id = confirmedOrder.id;
                  handleClose();
                  onViewOrderTrack(id);
                }}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
              >
                Track Order &amp; View Notifications
              </button>
            </div>
          ) : enrichedCart.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm font-medium text-slate-900">Your bag is currently empty.</p>
              <p className="text-xs text-zinc-500 mt-1">
                Select any wax fragment design from the catalog to compute localized cross-border
                shipping and duties.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="mt-5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
              >
                Browse Wax Catalog
              </button>
            </div>
          ) : step === 'bag' ? (
            <div className="space-y-6">
              {/* Line Items */}
              <div className="divide-y divide-zinc-200 border-b border-zinc-200">
                {enrichedCart.map(({ item, product, variant, unitPriceUsd }) => (
                  <div key={`${item.productId}-${item.variantId}`} className="py-4 flex gap-4">
                    <div className="w-16 h-16 rounded-md overflow-hidden border border-zinc-200 bg-stone-100 shrink-0">
                      <ProductImage
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            {product.name}
                          </p>
                          <p className="text-xs text-zinc-500 truncate">
                            {variant.designName} · {variant.weightGrams}g
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.productId, item.variantId)}
                          aria-label={`Remove ${product.name} ${variant.designName}`}
                          className="text-zinc-400 hover:text-red-700 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between">
                        <div className="inline-flex items-center border border-zinc-200 rounded">
                          <button
                            type="button"
                            aria-label={`Decrease quantity for ${variant.designName}`}
                            onClick={() =>
                              updateCartQty(item.productId, item.variantId, item.quantity - 1)
                            }
                            className="p-1 text-zinc-600 hover:text-slate-900 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-mono tabular-nums text-slate-900">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase quantity for ${variant.designName}`}
                            onClick={() =>
                              updateCartQty(item.productId, item.variantId, item.quantity + 1)
                            }
                            className="p-1 text-zinc-600 hover:text-slate-900 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <p className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                          {formatMoney(unitPriceUsd * item.quantity, currency)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Localized Cross-Border Logistics Calculator */}
              <div className="space-y-4">
                <h3 className="text-xs font-semibold text-slate-900">
                  Cross-Border Logistics &amp; Localized Duties
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="cart-region"
                      className="block text-xs text-zinc-600 mb-1"
                    >
                      Destination Region
                    </label>
                    <select
                      id="cart-region"
                      value={regionCode}
                      onChange={(e) => setRegionCode(e.target.value as ShippingRegionCode)}
                      className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-md text-slate-900"
                    >
                      {Object.values(SHIPPING_REGIONS).map((r) => (
                        <option key={r.code} value={r.code}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="cart-method"
                      className="block text-xs text-zinc-600 mb-1"
                    >
                      Fulfillment Tier
                    </label>
                    <select
                      id="cart-method"
                      value={shippingMethod}
                      onChange={(e) => setShippingMethod(e.target.value as ShippingMethodId)}
                      className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-md text-slate-900"
                    >
                      <option value="standard">Standard Cross-Border</option>
                      <option value="thermal_express">Climate-Controlled Express</option>
                      <option value="bulk_freight">Studio Pallet Freight</option>
                    </select>
                  </div>
                </div>

                {shippingQuote.thermalAdvisory && (
                  <div className="flex items-start gap-2.5 p-3 bg-amber-50/70 border border-amber-200 rounded-lg text-xs text-amber-900">
                    <ThermometerSnowflake className="w-4 h-4 shrink-0 mt-0.5 text-amber-800" />
                    <span>{shippingQuote.thermalAdvisory}</span>
                  </div>
                )}

                <div className="text-xs text-zinc-500 flex items-center justify-between">
                  <span>Dispatch Hub: {assignedWarehouse?.name}</span>
                  <span className="font-mono tabular-nums">
                    {(totalWeightGrams / 1000).toFixed(2)} kg · {shippingQuote.transitLabel}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <form id="checkout-form" onSubmit={handleSubmitOrder} className="space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md"
                >
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="chk-name" className="block text-xs font-medium text-slate-900 mb-1">
                  Full Name or Studio Name
                </label>
                <input
                  id="chk-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Maya Lin Studio"
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="chk-email"
                    className="block text-xs font-medium text-slate-900 mb-1"
                  >
                    Email (Status Alerts)
                  </label>
                  <input
                    id="chk-email"
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="orders@studio.com"
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="chk-phone"
                    className="block text-xs font-medium text-slate-900 mb-1"
                  >
                    Phone (SMS Courier)
                  </label>
                  <input
                    id="chk-phone"
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+1 415 555 0198"
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="chk-addr" className="block text-xs font-medium text-slate-900 mb-1">
                  Street Address &amp; City
                </label>
                <input
                  id="chk-addr"
                  type="text"
                  required
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="240 Mercer St, New York"
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="chk-postal"
                    className="block text-xs font-medium text-slate-900 mb-1"
                  >
                    Postal Code
                  </label>
                  <input
                    id="chk-postal"
                    type="text"
                    required
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="10012"
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="chk-region"
                    className="block text-xs font-medium text-slate-900 mb-1"
                  >
                    Country / Zone
                  </label>
                  <select
                    id="chk-region"
                    value={regionCode}
                    onChange={(e) => setRegionCode(e.target.value as ShippingRegionCode)}
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-md bg-white text-slate-900"
                  >
                    {Object.values(SHIPPING_REGIONS).map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <p className="text-xs text-zinc-500 pt-2">
                Fulfilling from <strong>{assignedWarehouse?.name}</strong> ({shippingQuote.transitLabel})
                with prepaid HS 1521.90 customs clearance and automated SMS/email tracking.
              </p>
            </form>
          )}
        </div>

        {/* Drawer Footer Totals & Actions */}
        {enrichedCart.length > 0 && step !== 'confirmed' && (
          <div className="px-6 py-4 border-t border-zinc-200 bg-[#FAFAFA] space-y-3">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatMoney(subtotalUsd, currency)}
                </span>
              </div>
              <div className="flex justify-between text-zinc-600">
                <span>
                  Shipping ({shippingQuote.qualifiesForFreeShipping ? 'Free threshold met' : shippingMethod.replace('_', ' ')})
                </span>
                <span className="font-mono tabular-nums text-slate-900">
                  {shippingQuote.shippingUsd === 0
                    ? 'Free'
                    : formatMoney(shippingQuote.shippingUsd, currency)}
                </span>
              </div>
              {shippingQuote.thermalPackagingUsd > 0 && (
                <div className="flex justify-between text-zinc-600">
                  <span>Thermal Cold-Chain Liner</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatMoney(shippingQuote.thermalPackagingUsd, currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-zinc-600">
                <span>Localized Duties &amp; VAT ({SHIPPING_REGIONS[regionCode].code})</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatMoney(shippingQuote.customsDutyUsd + shippingQuote.importTaxUsd, currency)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-slate-900 pt-2 border-t border-zinc-200">
                <span>Total Landed Cost</span>
                <span className="font-mono tabular-nums">
                  {formatMoney(shippingQuote.totalLandedUsd, currency)}
                </span>
              </div>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                onClick={handleProceedCheckout}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Continue to Cross-Border Checkout
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 border border-zinc-200 bg-white rounded-md hover:bg-zinc-50 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  className="flex-1 py-2.5 px-4 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Place Order · {formatMoney(shippingQuote.totalLandedUsd, currency)}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
