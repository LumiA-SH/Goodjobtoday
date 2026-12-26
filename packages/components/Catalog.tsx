import { useState } from "react";
import { useLayout, useListSelection } from "../hooks";
import { Icon } from "./Icon";
import { money, type Product, type Screen } from "./portal";
import type { RecordsData } from "./Records";

type Owned = RecordsData["inventory"][number];
type Item = Product | Owned;
const categories = [["전체", "전체"], ["consumable", "소모"], ["equipment", "장비"], ["misc", "기타"]];

function ProductCard({ item, picked, open }: { item: Item; picked: boolean; open: () => void }) {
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
            {"options" in item && <strong className="price mono">{money(item.options[0]?.price)}</strong>}
          </span>
          {"quantity" in item && <span className="stock-count mono">소지 {item.quantity}개</span>}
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

function Detail({ item, optionId, choose }: { item: Item; optionId: string; choose: (id: string) => void }) {
  const options = "options" in item ? item.options : [];
  const option = options.find((o) => o.id === optionId) ?? options[0];
  return (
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
            <div className="row between stockRow">
              <span>현재 소지 수량</span>
              <strong className="mono">{item.quantity}개</strong>
            </div>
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
      </div>
    </article>
  );
}

function Catalog({ screen, inventory }: { screen: Screen; inventory?: Owned[] }) {
  const { wide, split } = useLayout();
  const [category, filter] = useState("전체");
  const [selected, select] = useListSelection(split);
  const [optionId, choose] = useState("");
  const items = inventory ?? screen.data.products.filter((p) => category === "전체" || p.category === category);
  const active = items.find((item) => item.id === selected) ?? (split ? items[0] : undefined);
  const shop = screen.faction === "agency" ? "물자 보급소" : "사내 복지몰";
  const title = inventory ? "보유 물품" : shop;
  const detailOnly = !split && !!active;
  const tabs = !inventory && (
    <div className="shop-categories">
      {categories.map(([id, label]) => (
        <button className="category-btn" key={id} aria-pressed={category === id} onClick={() => {
          filter(id);
          choose("");
          select("");
        }}>
          {label}
        </button>
      ))}
    </div>
  );
  const grid = items.length ? (
    <div className="itemgrid" key={category}>
      {items.map((item) => (
        <ProductCard key={item.id} item={item} picked={item === active} open={() => {
          if (active !== item) choose("");
          select(item.id);
        }} />
      ))}
    </div>
  ) : (
    <div className="empty">
      <Icon name={inventory ? "box" : "shop"} />
      <b>{inventory ? "보유한 물품이 없습니다." : "등록된 상품이 없습니다."}</b>
    </div>
  );
  const detail = active && (
    <Detail key={active.id} item={active} optionId={optionId} choose={(id) => {
      select(active.id);
      choose(id);
    }} />
  );
  const head = detailOnly ? "product-detail-head" : inventory ? "inventory-pagehead" : "shop-pagehead";
  return (
    <>
      <div className={"compact-pagehead " + head}>
        <h1>
          {detailOnly || (inventory && !wide) ? (
            <button className="title-back" onClick={() => {
              if (detailOnly) {
                choose("");
                select("");
              } else screen.go("홈");
            }}>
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
          <div className="shop-inline-balance">
            <span>보유 포인트</span>
            <strong className="mono">{money(screen.data.profile?.points)}</strong>
          </div>
        )}
      </div>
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

export function Shop({ screen }: { screen: Screen }) {
  return <Catalog screen={screen} />;
}
