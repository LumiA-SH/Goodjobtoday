import { useEffect, useRef, useState } from "react";
import { useLayout, useListSelection } from "../hooks";
import { Icon } from "./Icon";
import { money, type Product, type Screen } from "./portal";
import type { RecordsData } from "./Records";

type Owned = RecordsData["inventory"][number];
type Item = Product | Owned;
const categories = [["전체", "전체"], ["consumable", "소모"], ["equipment", "장비"], ["misc", "기타"]];

type Stock = ReadonlyMap<string, number>;

function quantityOf(item: Item, stock?: Stock) {
  if ("quantity" in item) return item.quantity;
  if (!stock) return undefined;
  return item.options.reduce((n, option) => n + (stock.get(option.id) ?? 0), 0);
}

function priceOf(product: Product) {
  const prices = product.options.map((o) => o.price);
  if (!prices.length) return "—";
  const min = Math.min(...prices);
  return money(min) + (prices.some((price) => price !== min) ? "~" : "");
}

function useBalancePosition(detail: boolean, shop: boolean) {
  const heading = useRef<HTMLDivElement>(null);
  const floating = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = heading.current;
    const main = node?.closest("main");
    const header = document.querySelector(".topbar");
    if (!node || !main || !header) return;
    const sync = () => {
      const top = Math.max(0, header.getBoundingClientRect().bottom);
      const rect = node.getBoundingClientRect();
      if (detail) {
        node.style.setProperty("--product-sticky-top", top + "px");
        node.classList.toggle("is-stuck", rect.top <= top + 1 && window.scrollY > 0);
      } else if (floating.current) {
        const right = window.innerWidth - main.getBoundingClientRect().right + 12;
        floating.current.hidden = rect.top >= top + 4;
        floating.current.style.top = top + 8 + "px";
        floating.current.style.right = Math.max(12, right) + "px";
      }
    };
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
      node.classList.remove("is-stuck");
    };
  }, [detail, shop]);
  return { heading, floating };
}

type CardProps = { item: Item; picked: boolean; stock?: Stock; open: () => void };

function ProductCard({ item, picked, stock, open }: CardProps) {
  const count = quantityOf(item, stock);
  const title = "quantity" in item ? [item.title, item.name].filter(Boolean).join(" ") : item.title;
  const style = "card product product-v4 product-v5 product-v6" + (picked ? " picked" : "");
  const content = (
    <>
      <div className="product-art">
        <Icon name="box" />
      </div>
      <div className="productbody">
        <h3>{title}</h3>
        <div className="product-footer">
          <span className="product-price-slot">
            {"options" in item && <strong className="price mono">{priceOf(item)}</strong>}
          </span>
          {count !== undefined && <span className="stock-count mono">소지 {count}개</span>}
        </div>
      </div>
    </>
  );
  if ("quantity" in item)
    return (
      <article className={style}>
        <button className="product-card-main" aria-label={title + " 상세 보기"} aria-pressed={picked} onClick={open}>
          {content}
        </button>
      </article>
    );
  return (
    <button className={style} aria-label={title + " 상세 보기"} aria-pressed={picked} onClick={open}>
      {content}
    </button>
  );
}

type DetailProps = { item: Item; optionId: string; choose: (id: string) => void; stock?: Stock; split: boolean };

function Detail({ item, optionId, choose, stock, split }: DetailProps) {
  const options = "options" in item ? item.options : [];
  const option = options.find((o) => o.id === optionId) ?? options[0];
  const count = "quantity" in item ? item.quantity : stock && option ? stock.get(option.id) ?? 0 : undefined;
  const quantity = count !== undefined && (
    <div className={split ? "row between stockRow" : "row between"}>
      <span>현재 소지 수량</span>
      <strong className="mono">{count}개</strong>
    </div>
  );
  return (
    <>
      <article className="card detail-product">
        <div className="product-art detail-art">
          <Icon name="box" />
        </div>
        <div className="detail-copy">
          <h2>{item.title}</h2>
          {"quantity" in item ? (
            <>
              <p className="detail-option-label">{item.name}</p>
              <p className="detail-description">{item.body}</p>
            </>
          ) : (
            <>
              {options.length > 0 && (
                <div className="detail-options-inline">
                  <div className="detail-option-grid" role="group" aria-label="옵션">
                    {options.map((o) => (
                      <button key={o.id} className={"detail-choice" + (o === option ? " selected" : "")}
                        aria-pressed={o === option} onClick={() => choose(o.id)}>
                        {o.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <strong className="detail-price mono">{money(option?.price)}</strong>
              <p className="detail-description">{option?.body}</p>
            </>
          )}
          {split && quantity}
        </div>
      </article>
      {!split && quantity && <section className="card detail-buy">{quantity}</section>}
    </>
  );
}

type CatalogProps = { screen: Screen; inventory?: Owned[]; stock?: Stock };

function Catalog({ screen, inventory, stock }: CatalogProps) {
  const { wide, split } = useLayout();
  const [category, filter] = useState("전체");
  const [selected, select] = useListSelection(split);
  const [optionId, choose] = useState("");
  const items = inventory ?? screen.data.products.filter((p) => category === "전체" || p.category === category);
  const active = items.find((item) => item.id === selected) ?? (split ? items[0] : undefined);
  const shop = screen.faction === "agency" ? "물자 보급소" : "사내 복지몰";
  const title = inventory ? "보유 물품" : shop;
  const detailOnly = !split && !!active;
  const { heading, floating } = useBalancePosition(detailOnly, !inventory);
  const balance = (
    <>
      <span>보유 포인트</span>
      <strong className="mono">{money(screen.data.profile?.points)}</strong>
    </>
  );

  function openItem(item: Item) {
    if (active !== item) choose("");
    select(item.id);
  }

  function switchCategory(id: string) {
    filter(id);
    choose("");
    select("");
  }

  function back() {
    if (detailOnly) {
      choose("");
      select("");
    } else {
      screen.go("홈");
    }
  }

  const tabs = !inventory && (
    <div className="shop-categories" role="group" aria-label="상품 분류">
      {categories.map(([id, label]) => (
        <button className="category-btn" key={id} aria-pressed={category === id} onClick={() => switchCategory(id)}>
          {label}
        </button>
      ))}
    </div>
  );
  const grid = items.length ? (
    <div className="itemgrid" key={category}>
      {items.map((item) => (
        <ProductCard key={item.id} item={item} picked={item === active} stock={stock} open={() => openItem(item)} />
      ))}
    </div>
  ) : (
    <div className="empty">
      <Icon name={inventory ? "box" : "shop"} />
      <b>{inventory ? "보유한 물품이 없습니다." : "등록된 상품이 없습니다."}</b>
    </div>
  );
  const detail = active && (
    <Detail key={active.id} item={active} stock={stock} split={split} optionId={optionId} choose={(id) => {
      select(active.id);
      choose(id);
    }} />
  );
  const head = detailOnly ? "product-detail-head" : inventory ? "inventory-pagehead" : "shop-pagehead";
  return (
    <>
      <div className={"compact-pagehead " + head} ref={heading}>
        <h1>
          {detailOnly || (inventory && !wide) ? (
            <button className="title-back" onClick={back}>
              <Icon name="left" />
              {title}
            </button>
          ) : title}
        </h1>
        {inventory ? (
          !detailOnly && (
            <button className="btn secondary inventory-shop-btn" onClick={() => screen.go("상품")}>
              {shop}
            </button>
          )
        ) : (
          <div className="shop-inline-balance">{balance}</div>
        )}
      </div>
      {!inventory && !detailOnly && (
        <div className="shop-float-balance" ref={floating} hidden aria-hidden="true">
          {balance}
        </div>
      )}
      {split && active ? (
        <div className="catalog">
          {inventory ? grid : (
            <div className="goodsPane">
              {tabs}
              {grid}
            </div>
          )}
          <div className="selection" key={active.id}>
            {!inventory && (
              <div className="goodsHeading">
                <h2>상품 상세</h2>
              </div>
            )}
            {detail}
          </div>
        </div>
      ) : detailOnly ? detail : (
        <>
          {tabs}
          {grid}
        </>
      )}
    </>
  );
}

export function Inventory({ screen, items }: { screen: Screen; items: Owned[] }) {
  return <Catalog screen={screen} inventory={items} />;
}

export function Shop({ screen, items }: { screen: Screen; items?: Owned[] }) {
  const stock = items && new Map(items.map((item) => [item.id, item.quantity]));
  return <Catalog screen={screen} stock={stock} />;
}
