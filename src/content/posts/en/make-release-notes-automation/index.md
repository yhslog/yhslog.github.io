---
title: Fixing Missed Release Records with a One-Day Automation
description: "Release records kept slipping, so I wanted a fix no one had to remember. I compared a custom build with automation tools and solved it in a day on Make.com's free plan."
pubDate: 2024-12-10
tags: [automation, dev]
draft: false
aiTranslated: true
---

**How a one-day automation took release record-keeping, something I had to chase after every deploy, out of people's hands.**

## Background

The frontend team I lead can deploy whenever a change is ready, so we often deploy several times a day. Until then, the developer who deployed **logged the release in Google Calendar** by hand. Release notes also pile up on GitHub, but Google Calendar makes it easier to find things by date.

For example, if our Lighthouse score suddenly drops on December 2, or page views for a certain page fall sharply, the first thing we check is whether anything was deployed that day. For that, the calendar gives us an answer much faster than GitHub.

## The problem

Because people logged releases by hand, we ran into two problems.

1. **Missing records**: Every so often, a release never made it onto the calendar. The record still existed on GitHub, but when the calendar didn't have it, we had to go dig through GitHub. We logged releases in the calendar to find them quickly by date, yet we ended up searching two places.
2. **Inconsistent formats**: Each person wrote the event title, description, and time differently. Some put the release details in the title, and some changes were left out of the description. That made the records hard to scan or compare.

## The cause

Records went missing because logging was a manual step outside the deploy process. After deploying, a frontend developer had to remember to add the release to the calendar as a separate step, and that was easy to forget.

So every time a deploy announcement went up, I replied on Slack with "Please add it to the calendar," or reminded whoever was sitting next to me. As long as copying what was already in the GitHub release notes onto the calendar depended on someone's memory, this would never end. So I decided that every deploy should land on the calendar on its own.

## Choosing a solution

There were two ways to automate it.

- **Call the Google Calendar and Notion APIs directly** (inside the deploy pipeline, or from a separate server)
  - Pros: No dependency on an outside service
  - Cons: Authentication and API calls go into the pipeline and make it more complex, or we'd have to run a separate server
- **Use an automation service such as Make.com**
  - Pros: The pipeline only needs a change to call the service
  - Cons: We'd depend on an outside service

I had two criteria. The deploy pipeline had to stay simple so developers other than me could easily change it, and it had to cost nothing. Using an automation service met the first criterion. Among those services, [Make.com](https://www.make.com/) met the second as well: as of December 2024, its free plan allowed 2 scenarios and 1,000 operations per month.

I changed just one spot in the deploy pipeline (GitHub Actions) so it calls Make.com, and set up everything else in Make.com's editor. Including the time to learn Make.com, it took about a day.

## How it works

The automation runs in this order:

1. The deploy workflow (GitHub Actions) publishes a release note on **GitHub**, then calls a Make.com webhook.
2. The data is added to a designated database in **Notion**.
3. An event is created in **Google Calendar** at the release time.

![The Make.com scenario screen. Three modules are chained in order: Webhooks (Custom webhook), Notion (Create a Database Item), and Google Calendar (Create an Event)](./make-scenario.png)

A release note is published on GitHub only once, and the other two places get the record automatically. I picked those two because of our team's rules of thumb: questions about dates go to Google Calendar, and documents live in Notion. The team calendar already held team members' vacations and birthdays, development and QA schedules for major features, and planned release dates. By adding the actual releases, we could answer "what went out that day?" from the calendar too. We can also compare planned release dates with the days we actually shipped, side by side.

I added Notion as part of the Make.com automation. It costs no extra effort from anyone, and it keeps us true to the rule that every document can be found in Notion. Notion also has a calendar view, so you can look things up by date there as well.

Each run executes 3 modules once, so it uses 3 operations in total, which means the free plan can handle about 333 release records a month. That was plenty for how often our team releases.

## The results

Now, nobody has to say "Please add it to the calendar" after a deploy, and nobody has to do it when told. When a release note lands on GitHub, the record shows up in Notion and Google Calendar in the same format. The Notion database collects the tag, changes, author, and release time for every deploy, as shown below.

![A Notion "Release" database table. Columns for the release tag, changes (blurred), Contributor, and release time (Released at) show deploy records added automatically from November 26 to December 10, 2024](./notion-release-db.png)

In the six weeks since we started, not a single record went missing, and we never went over the free plan's limit. So when someone asks, "Did anything go out on December 2?", I can now answer accurately just by looking at the calendar.

Logging a single release is a small task, but chasing it several times a day was a real hassle. A small automation removed that hassle, and developers could spend more of their focus on fixing bugs and building new features.
