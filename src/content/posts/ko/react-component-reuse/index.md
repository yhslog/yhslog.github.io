---
title: 리액트 컴포넌트에서 재사용을 이해하고 활용하기
description: 리액트 컴포넌트의 재사용성과 효율성을 높이는 방법에 대해 설명합니다.
pubDate: 2024-11-18
tags: [frontend, dev]
cover: ./cover.png
coverAlt: 순환 화살표 사이에 REUSE라고 적힌 대표 이미지
ogStyle: cover
draft: true
---

최근 주니어 개발자의 코드리뷰를 진행하다 고개를 갸웃하게 되는 코드를 만났다. `컴포넌트를 재사용하고 있구나` 라고 생각했으나 막상 그 내부를 보니 내 생각과 달랐던 것이다. 처음에는 괜찮은 코드였으나 요구사항이 늘면서 배송 상태를 확인하는 if/else가 다른 컴포넌트에서도 동일하게 반복하고 있었던 것이다. 재사용은 맞지만, 재사용성에 대해 조금 더 고민할 필요가 있을 것 같아 그 차이가 무엇인지, 그리고 이미 알려진 디자인 패턴으로 어떻게 풀었는지 이야기 해보려고 한다.

## 왜 반복하면 안 되는 것일까

코드를 수정할 때 항상 마주하게 되는 것은 과거의 코드를 수정하는 일이다. 원래는 특정 조건에서 일어날 수 있는 일이 10개를 넘을 일이 없다고 기획했지만, 이 조건은 시간이 지나면서 20개로 늘어날 가능성이 매우 높다. 이런 변경에 대응할 때, 코드 여기저기에 10개에 대한 부분이 흩어져 있다면 일일이 찾아서 수정을 해야 하는 불편함이 있다. 그러나 누군가가 10이라는 숫자를 한 곳에만 잘 정의해 놓았다면 그 한 곳만 수정하는 것으로 이 요구사항에 빠르게 대응할 수 있게 된다. 즉, 코드의 효율성에 차이가 발생하게 된다.

## 배송 상태별 상품 카드

상품 카드를 아래와 같이 기획했다.

![배송 상태별 상품 카드 와이어프레임: 날짜, 배송 상태, 브랜드, 썸네일, 상품명, 옵션, 가격, 버튼, 추가 설명 영역](./product-card.png)

`Delivery status`는 현재 상태를 나타낸다. 이는 `상품 준비 중`, `배송 중`, `배송 완료`, `반품 접수 중`과 같은 것이다. 사용자가 이 버튼을 클릭하면 전체 프로세스 중 현재 어떤 단계인지를 모달로 확인할 수 있다. `배송 완료` 상태인 경우, 이를 강조하기 위해  `primary` 색상으로 표시한다. `반품 접수 중` 인 경우는 `secondary` 색상으로 표시하도록 한다.

`Buttons` 부분에서는 각 상태에 따라 다른 버튼을 표시할 수 있다. 예를 들어 `상품 준비 중`에는 `구매 취소` 버튼을 보여준다. `배송 중`인 경우에는 `배송 추적` 버튼을 노출시키며, `배송 완료` 상태에선 `구매 확정`버튼과 `반품 접수` 버튼을 표시한다. 그리고 `구매 완료` 상태에선 아무 버튼도 표시하지 않는다.

`Additional description` 부분에서도 상태에 따라 메시지를 다르게 표시할 수 있다. `배송 완료` 상태가 되면 `제품에 문제가 있을 경우 반품 접수는 3일 이내에 가능합니다.` 라고 안내한다.

물론 이런 요구사항이 처음부터 완벽하게 정리되어 전달되는 경우도 있겠지만, 프로젝트 진행 중에 기존 상품 카드에 이러한 요구사항이 추가되기도 한다. 이러한 경우, 가장 쉽게 요구사항을 대응하는 방법은 if/else 문을 활용하여 처리하는 것이다.

## 마주하게 된 리액트 컴포넌트 코드

`Buttons`컴포넌트는 정확히 하나의 컴포넌트이며, 여기에서는 `status`가 `props`로 전달되었다. 이 `props`에 따라 `Buttons`가 각기 다른 역할을 하도록 정의되어 있었다.

```tsx
function ProductCardButtons({ deliveryStatus }: { deliveryStatus: DeliveryStatus }) {
  if (deliveryStatus === 'PREPARE') return <CancelOrder />
  if (deliveryStatus === 'DELIVERING') return <TrackOrder />
  if (deliveryStatus === 'DELIVERED') return <><ConfirmOrder /><RefundOrder /></>
  return null  
}
```

하나의 함수를 재사용할 수 있다. 만약 이 상품 카드에서 다른 모든 곳이 배송 상태에 따라 동일하지만 버튼만 바뀌는 경우에는 이 코드가 문제없다고 본다. 아마 이 코드를 작성한 분도 처음에는 이 부분만 변경된다고 전달받았을 것이다. 그러나 요구사항은 달라졌고 변경 범위가 확대되었다. 그래서 배송상태에 따라 다른 곳도 수정해주어야 한다.

```tsx
interface Props {
  deliveryStatus: DeliveryStatus
}

function ProductDeliveryStepDescription({ deliveryStatus }: Props) {
  const buttonColor = useMemo(() => {
    if (deliveryStatus === 'REFUND') return "secondary-color"
    if (deliveryStatus === 'DELIVERED') return "primary-color"
    return ""
  }, [deliveryStatus])

  return <Button className={buttonColor} onClick={() => onShowSteps(deliveryStatus)}>{DELIVERY_STATUS[deliveryStatus]}</Button>
}

function AdditionalDescription({ deliveryStatus }: Props) {
  if (deliveryStatus === 'DELIVERED') return <Description>You must report any issues with the product within 3 days of receipt</Description>
  return null
}
```

코드가 반복되고 있는 것 같지 않지만, `deliveryStatus를 확인해야 한다` 라는 부분이 반복된다. 이 코드를 유지보수하기 쉬운가라고 할 때 분명히 아니라고 할 수 있다. 예를 들어 `교환 접수` 라는 상태가 추가된다고 생각해 보자. 그러면 우리는 요구 사항에 맞춰 `ProductCardButtons` 부터 `AdditionalDescription` 까지 돌아다니면서 if/else 문을 추가해 주어야 한다. 그리고 새로운 상태가 추가될 때마다 `ProductCardButtons`와 `AdditionalDescription` 컴포넌트의 if/else는 길어질 것이다.

## 더 재사용할 수 있게 리팩터링

리액트가 아닌 세상에서는 이런 경우에 대한 디자인 패턴이 존재한다. 팩토리 패턴과 빌더를 적절히 활용하여 객체를 생성할 수 있다.

```ts
switch(deliveryStatus) {
  case 'PREPARE':
    return new ProductCardBuilder()
      .setTitle()...
      .setButtons(new CancelOrder())
      .build()
  case 'DELIVERING':
    return new ProductCardBuilder()
      .setTitle()...
      .setButtons(new TrackOrder())
      .build()
  case 'DELIVERED':
    return new ProductCardBuilder()
      .setTitle()...
      .setStatusButtonColor('primary')
      .setButtons(new Composite(new ConfirmOrder(), new RefundOrder()))
      .setAdditionalDescription(new Description('You must report any issues with the product within 3 days of receipt'))
      .build()
    ....
}
```

새로운 상태가 추가되는 경우, 이 팩토리에만 if/else를 추가하면 된다. 상품 카드에 대한 전반적인 요구사항이 변경된다면 `ProductCard`에서 요구사항을 반영하면 된다. 이 팩토리와 빌더 패턴을 도입하면 아래와 같이 구현할 수 있다.

```tsx
switch(deliveryStatus) {
  case 'PREPARE':
    return <ProductCard title={} ... buttons={<CancelOrder product={product}/>} />
  case 'DELIVERING':
    return <ProductCard title={} ... buttons={<TrackOrder product={product} />} />
  case 'DELIVERED':
    return <ProductCard
      title={}
      ...
      statusStepButton={<DescriptionButton className="primary">{DELIVERY_STATUS[deliveryStatus]}</DescriptionButton>}
      buttons={<><ConfirmOrder product={product}/><RefundOrder product={product} /></>}
      additionalDescription={<Desc>You must report any issues with the product within 3 days of receipt</Desc>}
    />
  case ....
}
```

이렇게 하면 새로운 상태가 추가되거나 전반적인 요구사항이 변경되어도 해당 부분만 수정하여 코드를 효율적으로 유지보수할 수 있다. 다만 `ProductCard`에 포함되는 컴포넌트들이 `props`로 넘어가게 되어 있어서 코드 파악이 어려울 수 있다. 이러한 경우 문서와 주석이 필요할 수 있으나 최대한 코드 자체만으로도 이해할 수 있도록 작성하는 것이 바람직하다고 생각한다.

## Compound Component Pattern 활용하기

더 좋은 방법이 없을까? 대부분의 뛰어난 사람들은 이미 이런 문제를 고민해 왔고 그 결과 디자인 패턴이라는 것이 나왔다. 리액트에서는 이런 상황에서 쓸 수 있는 [Compound Component Pattern](https://www.freecodecamp.org/news/compound-components-pattern-in-react/) 이 있다. Compound Component는 여러 컴포넌트가 하나의 부모 아래에서 상태를 공유하며 함께 동작하도록 만드는 패턴이다. HTML의 `<select>`와 `<option>`처럼, 부모(`ProductCard`)는 공통 상태와 틀을 맡고, 쓰는 쪽은 `ProductCard.Title`, `ProductCard.Buttons` 같은 자식 컴포넌트 가운데 필요한 것만 골라 원하는 순서로 조립한다. 덕분에 상태마다 다른 구성을 props를 늘리지 않고 표현할 수 있다. 이 패턴을 적용해 보자.

```tsx
switch(deliveryStatus) {
  case 'PREPARE':
    return (
      <ProductCard>
        <ProductCard.Title>{title}</ProductCard.Title>
        <ProductCard.DescriptionButton>{DELIVERY_STATUS[deliveryStatus]}</ProductCard.DescriptionButton>
        ...
        <ProductCard.Buttons>
          <CancelOrder product={product}/>
        </ProductCard.Buttons>
      </ProductCard>
    )
  case 'DELIVERING':
    return (
      <ProductCard>
        <ProductCard.Title>{title}</ProductCard.Title>  
        <ProductCard.DescriptionButton>{DELIVERY_STATUS[deliveryStatus]}</ProductCard.DescriptionButton>
        ...
        <ProductCard.Buttons>
          <TrackOrder product={product}/>
        </ProductCard.Buttons>
      </ProductCard>
    )
  case 'DELIVERED':
    return (
      <ProductCard>
        <ProductCard.Title>{title}</ProductCard.Title>
        <ProductCard.DescriptionButton className="primary">{DELIVERY_STATUS[deliveryStatus]}</ProductCard.DescriptionButton> 
          ...
        <ProductCard.Buttons>
          <ConfirmOrder product={product}/><RefundOrder product={product} />
        </ProductCard.Buttons>
        <ProductCard.Footer>
          <Desc>You must report any issues with the product within 3 days of receipt</Desc>
        </ProductCard.Footer>
      </ProductCard>
  )
  case ....
}
```

`ProductCard.DescriptionButton` 컴포넌트는 동일하게 사용되지만 요구사항에 따라 `DELIVERED` 상태일 때만 `className`이 `primary`로 지정되었다. 또한 `Footer`도 필요에 따라 추가되었다. 즉, 전체적으로 동일한 UI를 유지하면서 각 상태별로 색상뿐만 아니라 레이아웃을 추가할 수 있는 자유도를 얻었다. 더불어 `props`로 컴포넌트를 넘기는 것보다 더 직관적인 형태를 유지한다. 다만 팩토리 파일의 역할이 `현재 배송 상태에 따라 적절한 상품 카드를 전달한다` 는 것으로 정의한다면, `DELIVERED` 상태에 대한 푸터 문구를 변경하기 위해 이 파일을 수정하는 것은 역할 분담이 잘못되었다고 할 수 있다. 그래서 각 상태는 각기 다른 파일로 만들어 준다.

```tsx
/* DeliveryStatusProductCardFactory.tsx */

switch(deliveryStatus) {
  case 'PREPARE':
    return <PrepareProductCard product={product} />
  case 'DELIVERING':
    return <DeliveringProductCard product={product} />
  case 'DELIVERED':
    return <DeliveredProductCard product={product} />
  case ....
}
```

---

```tsx
/* DeliveredProductCard.tsx */
function DeliveredProductCard({ product }) {
  return (
    <ProductCard>
      <ProductCard.Title>{title}</ProductCard.Title>
      <ProductCard.DescriptionButton className="primary">{DELIVERY_STATUS[deliveryStatus]}</ProductCard.DescriptionButton> 
        ...
      <ProductCard.Buttons>
        <ConfirmOrder product={product}/><RefundOrder product={product} />
      </ProductCard.Buttons>
      <ProductCard.Footer>
        <Desc>You must report any issues with the product within 3 days of receipt</Desc>
      </ProductCard.Footer>
    </ProductCard>
  )
}
```

만약 새로운 배송 상태가 정의된다면 팩토리 파일에 새로운 상태에 대한 상품 카드를 정의하면 된다. `배송 완료`에 대한 상품 카드 요구사항이 변경되면 `DeliveredProductCard`파일을 수정하면 된다. 상품 카드에 대한 레이아웃이 변경되면 `ProductCard.tsx`파일을 변경하면 된다.

---

테스트 코드 작성도 간결해진다. `DeliveryStatusProductCardFactory.tsx` 에서 `PrepareProductCard`, `DeliveringProductCard`, `DeliveredProductCard` 를 목(Mock)으로 만들고 `deliveryStatus`에 따라 작성한 목 컴포넌트가 전달되는지 확인하면 된다.

`PrepareProductCard`, `DeliveringProductCard`, `DeliveredProductCard` 는 `ProductCard`를 목으로 두고 각 상태에 맞는 값이 전달되었는지 확인하면 된다.

`ProductCard`는 UI에 맞게 표현하고 있는지 확인하는 테스트 코드를 작성하면 된다.

## 결론

이 글에서 배송 상태에 따라 다르게 그려지는 상품 카드를 이용해 코드의 재사용을 바라보는 관점의 차이를 살펴보았다.

함수를 함께 쓰는 것이 곧 재사용은 아니다. 간단한 로직의 `ProductCardButtons` 하나였다면 좋은 재사용이었을 것이다. 하지만 그 안에서 if/else로 상태를 처리하다 보니, 배송 상태를 확인하는 판단은 컴포넌트마다 되풀이되었다. 같은 판단은 팩토리 한곳에 모아서 판단을 재사용할 수 있게 하고, 화면은 Compound Component로 필요한 조각을 골라 조립하게 만드는 것이 이 글에서 말하고 싶은 재사용이다.

실제로 이 구조를 적용한 뒤에는 배송 상태가 늘거나 줄어도 고칠 곳은 팩토리와 그 상태의 카드 파일, 두 곳뿐이었다.

그렇다고 늘 이 구조가 정답은 아니다. 처음 시작은 YAGNI 원칙에 따라 if/else로 충분하다. 이러한 로직이 코드 곳곳에 퍼지는 것이 눈에 보인다면 그때가 구조를 고민할 시점이다. 너무 이른 단계에서 Compound Component를 사용하면 파일이 늘고 구조가 한 단계 깊어지는 비용도 있으니 말이다.

만약 이 구조로도 감당할 수 없는 새 요구사항이 생긴다면 두 팔 벌려 환영하겠다. **"와, 블로그 글을 또 하나 쓸 수 있겠다."**
