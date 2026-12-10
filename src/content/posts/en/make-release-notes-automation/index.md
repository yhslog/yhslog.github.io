---
title: Automating Release Records with Make.com
description: "Make.com automatically logs each GitHub release note to a Notion database and Google Calendar, ending missed deploy records and inconsistent formats on our team."
pubDate: 2024-12-10
tags: [automation, dev]
draft: true
aiTranslated: true
---

**I set up our release notes to be recorded in Notion and Google Calendar automatically.**

## Background

The Trenbe frontend team can deploy whenever a change is ready, so we often deploy several times a day. Until recently, whoever ran the deploy **recorded the release in Google Calendar** by hand. Release notes also pile up on GitHub, but we kept a calendar record because it makes releases easy to find by date.

For example, if our Lighthouse score suddenly dropped on December 2, 2024, or page views for a certain page plunged on December 2, we need to check whether a related deploy went out. In those moments, a calendar entry is much quicker to find than a record on GitHub.

## The problem

Still, because people were recording releases by hand, we had two problems.

1. **Missing records**: Now and then a record was skipped, so we couldn't tell exactly which deploy happened at a given time.
2. **Inconsistent formats**: Each person wrote the Google Calendar title and details in their own way, which made it hard to manage release notes consistently.

## The solution: automation

To solve this, I used a no-code platform called [Make.com](http://make.com/). Make.com is a tool that connects apps and services such as Google Suite, Slack, and GitHub so you can **automate your work**. On top of that, even the free plan allows up to 2 scenarios and 1,000 operations a month, so we could adopt it at no cost.

**How the scenario works**

I designed the automation as the following process:

1. When a release note is published on **GitHub**, it triggers the Make.com API.
2. The data is added to a designated database in **Notion**.
   1. Notion also supports a calendar view, so we can look up releases in Notion the same way we did in Google Calendar.
   2. By keeping every document in Notion, we can keep the idea that any search for a document starts in Notion.
3. An event is created in **Google Calendar** based on the release time.

The process uses 3 operations in total, so it can handle about 333 release records a month. That comfortably covers how often we release, and it fits within the free plan.

![The Make.com scenario screen. Three modules are chained in order: Webhooks (Custom webhook), Notion (Create a Database Item), and Google Calendar (Create an Event)](./make-scenario.png)

## The results

With this automation, people no longer have to do a task that is repetitive but essential. Developers can now focus on **more valuable work**, and the problem of missing or inconsistent release records is gone. It reminded me once again that automating work isn't just about efficiency; it's an important tool that helps a team commit to the work that matters more.

![A Notion "Release" database table. Columns for the release tag, changes (blurred), Contributor, and release time (Released at) show deploy records added automatically from November 26 to December 10, 2024](./notion-release-db.png)
