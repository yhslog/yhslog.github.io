---
title: Understanding and Utilizing Reusability in React Components
description: "Are you reusing code the right way? How I used the Compound Component and Factory patterns to clean up if/else checks repeated across React components."
pubDate: 2024-11-18
tags: [frontend, dev]
cover: ./cover.png
coverAlt: Cover image with the word REUSE between two circular arrows
ogStyle: cover
aiTranslated: true
---

Not long ago, while reviewing a junior developer's code, I came across something that made me tilt my head. At first I thought, "Nice, they're reusing the component." But once I looked inside, it wasn't what I expected. The code had been fine at first, but as requirements grew, the same if/else checks on the delivery status were being repeated in other components too. It was reuse, yes, but the reusability deserved a closer look. So in this post, I want to talk about what that difference is, and how I solved it with well-known design patterns.

## Why Shouldn't We Repeat Ourselves?

Changing code is a fight with the past. A spec that said a certain condition would never have more than 10 cases can easily become 20 over time. That isn't a mistake in the spec; the situation simply changed. If the code that handles that 10 is scattered around, you have to find and fix every piece of it by hand. Miss even one, and you are likely to create another problem. But if someone defined the number 10 well, in one place, you can change just that spot and adapt without causing new issues. Even for the same requirement, how the code is structured makes a big difference in how much work a developer has to do and how much risk they take on.

## Example: A Product Card by Delivery Status

We designed the product card as follows.

![Wireframe of the product card by delivery status: date, delivery status, brand, thumbnail, product name, options, price, buttons, and additional description](./product-card.png)

`Delivery status` shows the current delivery state, such as `preparing`, `in transit`, `delivered`, `return processing`, or `purchase completed`. When the user clicks this button, a modal shows which step of the whole process they are at. In the `delivered` state, it is highlighted with the `primary` color. In the `return processing` state, it uses the `secondary` color.

The `Buttons` section shows different buttons depending on the state. For example, in the `preparing` state, it shows a `cancel purchase` button. While `in transit`, it shows a `track delivery` button, and in the `delivered` state, it shows `confirm purchase` and `request return` buttons. In the `purchase completed` state, no buttons are shown.

The `Additional description` section also shows a different message depending on the state. In the `delivered` state, it tells the user, `If there is a problem with the product, you can request a return within 3 days.`

Of course, requirements like these are sometimes fully defined from the start, but they are often added to an existing product card in the middle of a project. In that case, the easiest way to handle them is with if/else.

## The Problem: Scattered Status Checks

`ProductCardButtons` is a single component that receives `deliveryStatus` as `props`. It then shows different buttons based on that value.

```tsx
function ProductCardButtons({ deliveryStatus }: { deliveryStatus: DeliveryStatus }) {
  if (deliveryStatus === 'PREPARE') return <CancelOrder />
  if (deliveryStatus === 'DELIVERING') return <TrackOrder />
  if (deliveryStatus === 'DELIVERED') return <><ConfirmOrder /><RefundOrder /></>
  return null  
}
```

If only the buttons on the product card change with the delivery status and everything else stays the same, I think this code is fine. The person who wrote it was probably told at first that only this part would change. But the requirements changed, and the scope of the change grew. Now other parts also need to change based on the delivery status.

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

The code doesn't look repetitive, but the decision "check `deliveryStatus`" is repeated in every component. Is this code easy to maintain? I don't think so. Imagine a new `exchange request` state is added. We would have to go through every component, from `ProductCardButtons` to `AdditionalDescription`, adding if/else statements to match the new requirement. And every time a new state is added, the if/else chains in `ProductCardButtons` and `AdditionalDescription` will keep getting longer.

## First Improvement: Gather It in a Factory

Outside the React world, there are already design patterns for cases like this. By combining the Factory pattern and the Builder pattern, we can create the right object for each state.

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

When a new state comes along, we only need to add one more `case` to this factory. When the requirements for the product card as a whole change, we only need to change `ProductCard`. Bringing this idea into React looks like this:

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

This way, even when a new state is added or the overall requirements change, we only need to change the relevant part. However, because every component that goes into `ProductCard` is passed as `props`, it's hard to see at a glance how the card is actually rendered. Documentation and comments can help, but I prefer code that can be understood on its own.

So, is there a way to put together a different card for each state without passing everything through props?

## Second Improvement: Compose with Compound Components

In React, there is the [Compound Component Pattern](https://www.freecodecamp.org/news/compound-components-pattern-in-react/) for situations like this. Compound Components is a pattern in which several components work together under one parent and share its state. Like HTML's `<select>` and `<option>`, the parent (`ProductCard`) owns the shared state and the overall frame, while the caller picks only the child components it needs, such as `ProductCard.Title` and `ProductCard.Buttons`, and arranges them in any order. This lets us express a different layout for each state without adding more props. Let's apply this pattern.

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

Every state uses the same `ProductCard.DescriptionButton`, and only `DELIVERED` gets the `primary` `className`. The `Footer` is also added only where it's needed. In other words, the overall UI stays the same while each state is free to change its colors and layout. Above all, you can see which pieces make up the card just by reading the JSX. There's no need to follow prop names and guess, as there was when we passed components as props. However, the factory file's job is "picking the right product card for the delivery status." If we had to edit this file just to change the footer text for the `DELIVERED` state, its responsibilities would be mixed. So we split each state's card into its own file.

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

When a new delivery status comes along, we create a card file for it and connect it to the factory. If the requirements for the `delivered` card change, we only touch `DeliveredProductCard`; if the overall product card layout changes, we only touch `ProductCard.tsx`.

---

Tests become simpler, too.

- **Factory** (`DeliveryStatusProductCardFactory.tsx`): replace the three cards with mocks and check that the right card is rendered for each `deliveryStatus`.
- **Per-state cards** (`PrepareProductCard`, `DeliveringProductCard`, `DeliveredProductCard`): mock `ProductCard` and check that the right values are passed for each state.
- **`ProductCard`**: check that the UI is rendered as designed.

## Conclusion

In this post, we used a product card that renders differently by delivery status to look at different perspectives on code reuse.

Sharing a function is not the same as reuse. If `ProductCardButtons` had stayed a single component with simple logic, it would have been good reuse. But because it handled every state with if/else inside, the decision of checking the delivery status ended up repeated in every component. What I mean by reuse in this post is this: gather that decision in one place, the factory, so the decision itself can be reused, and let the screen be assembled from just the pieces it needs with Compound Components.

After we actually applied this structure, whenever delivery states were added or removed, there were only two places to change: the factory and that state's card file.

That said, this structure isn't always the answer. Following YAGNI, if/else is enough to start with. When you see this kind of logic spreading across the codebase, that's the time to think about structure. Adopting Compound Components too early has its own cost: more files and one more layer of structure.

And if a new requirement comes along that even this structure can't handle, I'll welcome it with open arms. **"Wow, I get to write another blog post."**
