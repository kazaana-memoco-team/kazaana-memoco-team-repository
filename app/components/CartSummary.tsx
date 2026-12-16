import type {CartApiQueryFragment} from 'storefrontapi.generated';
import type {CartLayout} from '~/components/CartMain';
import {CartForm, Money, type OptimisticCart} from '@shopify/hydrogen';
import {useEffect, useId, useRef} from 'react';
import {Link, useFetcher, useRouteLoaderData} from 'react-router';
import {applyDiscount} from '~/lib/pricing';
import type {Address} from '~/lib/addresses';
import type {RootLoader} from '~/root';

type CartSummaryProps = {
  cart: OptimisticCart<CartApiQueryFragment | null>;
  layout: CartLayout;
};

export function CartSummary({cart, layout}: CartSummaryProps) {
  const rootData = useRouteLoaderData<RootLoader>('root');
  const className =
    layout === 'page' ? 'cart-summary-page' : 'cart-summary-aside';
  const summaryId = useId();
  const discountsHeadingId = useId();
  const discountCodeInputId = useId();
  const giftCardHeadingId = useId();
  const giftCardInputId = useId();

  return (
    <div aria-labelledby={summaryId} className={className}>
      <h4 id={summaryId}>合計</h4>
      <dl role="group" className="cart-subtotal">
        <dt>通常価格（小計）</dt>
        <dd>
          {cart?.cost?.subtotalAmount?.amount ? (
            <s><Money data={cart?.cost?.subtotalAmount} /></s>
          ) : (
            '-'
          )}
        </dd>
      </dl>
      <dl role="group" className="cart-subtotal">
        <dt>会員価格（小計）</dt>
        <dd>
          {cart?.lines?.nodes?.length ? (
            <Money
              data={{
                amount: String(
                  cart.lines.nodes.reduce((sum, line: any) => {
                    const memberPrice = applyDiscount(
                      line.merchandise.price,
                      line.merchandise.product?.handle,
                      rootData?.discountMap,
                    );
                    return sum + Number(memberPrice.amount) * line.quantity;
                  }, 0)
                ),
                currencyCode: cart.cost?.subtotalAmount?.currencyCode ?? 'JPY',
              }}
            />
          ) : (
            '-'
          )}
        </dd>
      </dl>
      {/* 割引額の合計（お得感の演出）。会員価格＝割引適用後の合計 */}
      {cart?.lines?.nodes?.length ? (
        <dl role="group" className="cart-subtotal cart-savings-total">
          <dt>割引額の合計</dt>
          <dd>
            -
            <Money
              data={{
                amount: String(
                  cart.lines.nodes.reduce((sum, line: any) => {
                    const memberPrice = applyDiscount(
                      line.merchandise.price,
                      line.merchandise.product?.handle,
                      rootData?.discountMap,
                    );
                    return (
                      sum +
                      (Number(line.merchandise.price.amount) -
                        Number(memberPrice.amount)) *
                        line.quantity
                    );
                  }, 0),
                ),
                currencyCode: cart.cost?.subtotalAmount?.currencyCode ?? 'JPY',
              }}
            />
          </dd>
        </dl>
      ) : null}
      {/* 会員制サイトのためディスカウントコード/ギフトカード入力は提供しない */}
      <CartCheckoutActions
        checkoutUrl={cart?.checkoutUrl}
        addresses={rootData?.addresses ?? []}
      />
    </div>
  );
}

function CartCheckoutActions({
  checkoutUrl,
  addresses,
}: {
  checkoutUrl?: string;
  addresses: Address[];
}) {
  if (!checkoutUrl) return null;

  const defaultId =
    addresses.find((a) => a.is_default)?.id ?? addresses[0]?.id ?? '';

  return (
    <div>
      {/* Draft Orders API で会員価格を確定してチェックアウトへ */}
      <form method="post" action="/api/checkout">
        {addresses.length > 0 && (
          <div className="checkout-address-select">
            <label htmlFor="checkout-address">お届け先</label>
            <select id="checkout-address" name="address_id" defaultValue={defaultId}>
              {addresses.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.recipient_name}
                  {a.label ? `（${a.label}）` : ''}
                  {a.is_default ? ' ★' : ''}
                </option>
              ))}
              <option value="">次の画面で入力する</option>
            </select>
            <Link to="/mypage/addresses" className="checkout-address-manage">
              お届け先を管理
            </Link>
          </div>
        )}
        <button type="submit" className="checkout-button">
          会員価格でチェックアウト &rarr;
        </button>
      </form>
      <br />
    </div>
  );
}

function CartDiscounts({
  discountCodes,
  discountsHeadingId,
  discountCodeInputId,
}: {
  discountCodes?: CartApiQueryFragment['discountCodes'];
  discountsHeadingId: string;
  discountCodeInputId: string;
}) {
  const codes: string[] =
    discountCodes
      ?.filter((discount) => discount.applicable)
      ?.map(({code}) => code) || [];

  return (
    <section aria-label="Discounts">
      {/* Have existing discount, display it with a remove option */}
      <dl hidden={!codes.length}>
        <div>
          <dt id={discountsHeadingId}>Discounts</dt>
          <UpdateDiscountForm>
            <div
              className="cart-discount"
              role="group"
              aria-labelledby={discountsHeadingId}
            >
              <code>{codes?.join(', ')}</code>
              &nbsp;
              <button type="submit" aria-label="Remove discount">
                Remove
              </button>
            </div>
          </UpdateDiscountForm>
        </div>
      </dl>

      {/* Show an input to apply a discount */}
      <UpdateDiscountForm discountCodes={codes}>
        <div>
          <label htmlFor={discountCodeInputId} className="sr-only">
            Discount code
          </label>
          <input
            id={discountCodeInputId}
            type="text"
            name="discountCode"
            placeholder="Discount code"
          />
          &nbsp;
          <button type="submit" aria-label="Apply discount code">
            Apply
          </button>
        </div>
      </UpdateDiscountForm>
    </section>
  );
}

function UpdateDiscountForm({
  discountCodes,
  children,
}: {
  discountCodes?: string[];
  children: React.ReactNode;
}) {
  return (
    <CartForm
      route="/cart"
      action={CartForm.ACTIONS.DiscountCodesUpdate}
      inputs={{
        discountCodes: discountCodes || [],
      }}
    >
      {children}
    </CartForm>
  );
}

function CartGiftCard({
  giftCardCodes,
  giftCardHeadingId,
  giftCardInputId,
}: {
  giftCardCodes: CartApiQueryFragment['appliedGiftCards'] | undefined;
  giftCardHeadingId: string;
  giftCardInputId: string;
}) {
  const giftCardCodeInput = useRef<HTMLInputElement>(null);
  const removeButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const previousCardIdsRef = useRef<string[]>([]);
  const giftCardAddFetcher = useFetcher({key: 'gift-card-add'});
  // 外したギフトカードの位置。描画には使わないので state ではなく ref に持つ
  // （effect の中で state を戻すと描画が余計に1回走る）
  const removedCardIndexRef = useRef<number | null>(null);

  useEffect(() => {
    if (giftCardAddFetcher.data) {
      if (giftCardCodeInput.current !== null) {
        giftCardCodeInput.current.value = '';
      }
    }
  }, [giftCardAddFetcher.data]);

  useEffect(() => {
    const currentCardIds = giftCardCodes?.map((card) => card.id) || [];
    const removedCardIndex = removedCardIndexRef.current;

    if (removedCardIndex !== null && giftCardCodes) {
      const focusTargetIndex = Math.min(
        removedCardIndex,
        giftCardCodes.length - 1,
      );
      const focusTargetCard = giftCardCodes[focusTargetIndex];
      const focusButton = focusTargetCard
        ? removeButtonRefs.current.get(focusTargetCard.id)
        : null;

      if (focusButton) {
        focusButton.focus();
      } else if (giftCardCodeInput.current) {
        giftCardCodeInput.current.focus();
      }

      removedCardIndexRef.current = null;
    }

    previousCardIdsRef.current = currentCardIds;
  }, [giftCardCodes]);

  const handleRemoveClick = (cardId: string) => {
    const index = previousCardIdsRef.current.indexOf(cardId);
    if (index !== -1) {
      removedCardIndexRef.current = index;
    }
  };

  return (
    <section aria-label="Gift cards">
      {giftCardCodes && giftCardCodes.length > 0 && (
        <dl>
          <dt id={giftCardHeadingId}>Applied Gift Card(s)</dt>
          {giftCardCodes.map((giftCard) => (
            <dd key={giftCard.id} className="cart-discount">
              <RemoveGiftCardForm
                giftCardId={giftCard.id}
                lastCharacters={giftCard.lastCharacters}
                onRemoveClick={() => handleRemoveClick(giftCard.id)}
                buttonRef={(el: HTMLButtonElement | null) => {
                  if (el) {
                    removeButtonRefs.current.set(giftCard.id, el);
                  } else {
                    removeButtonRefs.current.delete(giftCard.id);
                  }
                }}
              >
                <code>***{giftCard.lastCharacters}</code>
                &nbsp;
                <Money data={giftCard.amountUsed} />
              </RemoveGiftCardForm>
            </dd>
          ))}
        </dl>
      )}

      <AddGiftCardForm fetcherKey="gift-card-add">
        <div>
          <label htmlFor={giftCardInputId} className="sr-only">
            Gift card code
          </label>
          <input
            id={giftCardInputId}
            type="text"
            name="giftCardCode"
            placeholder="Gift card code"
            ref={giftCardCodeInput}
          />
          &nbsp;
          <button
            type="submit"
            disabled={giftCardAddFetcher.state !== 'idle'}
            aria-label="Apply gift card code"
          >
            Apply
          </button>
        </div>
      </AddGiftCardForm>
    </section>
  );
}

function AddGiftCardForm({
  fetcherKey,
  children,
}: {
  fetcherKey?: string;
  children: React.ReactNode;
}) {
  return (
    <CartForm
      fetcherKey={fetcherKey}
      route="/cart"
      action={CartForm.ACTIONS.GiftCardCodesAdd}
    >
      {children}
    </CartForm>
  );
}

function RemoveGiftCardForm({
  giftCardId,
  lastCharacters,
  children,
  onRemoveClick,
  buttonRef,
}: {
  giftCardId: string;
  lastCharacters: string;
  children: React.ReactNode;
  onRemoveClick?: () => void;
  buttonRef?: (el: HTMLButtonElement | null) => void;
}) {
  return (
    <CartForm
      route="/cart"
      action={CartForm.ACTIONS.GiftCardCodesRemove}
      inputs={{
        giftCardCodes: [giftCardId],
      }}
    >
      {children}
      &nbsp;
      <button
        type="submit"
        aria-label={`Remove gift card ending in ${lastCharacters}`}
        onClick={onRemoveClick}
        ref={buttonRef}
      >
        Remove
      </button>
    </CartForm>
  );
}
