# Game design

## The idea

A whole life in about fifteen minutes. **One life is one day:** the sky on the main screen moves from dawn at birth to night in old age, and the sun's position is your age.

## The loop

1. Do what you want this year: work, people, activities, purchases.
2. Tap **Age**. Money, career, health and relationships move on one year.
3. Something may happen. Some events need a decision before you can go on.
4. Repeat until the life ends, then start another.

## Rules

- **Stats** run from 0 to 100: health, happiness, smarts, looks. Happiness drifts towards 60. Health drifts towards what is normal for your age.
- **Once a year:** each activity, job application and visit can be done once between birthdays.
- **Money** never drops below zero. What you cannot pay becomes debt at 4% a year, and half of any cash above $2,000 goes to repaying it.
- **Costs** start at 18. Under 23 and without a job you live at home cheaply. After that you pay living costs, and rent unless you own a home.
- **Work** opens at 16. Smarts help you get hired and promoted. Retirement is at 65, with a pension.
- **University** takes four years and adds a $24,000 loan.
- **Property** tends to rise in value and vehicles fall. Selling costs 5%.
- **Relationships** fade without time spent. Partners are always 18 or over.
- **Death** becomes more likely with age and poor health. In 2,000 simulated lives the middle lifespan is about 82. Nobody dies before 18.

## How the big systems connect

1. **Policy moves the economy.** Lower taxes and better roads and schools raise growth. Borrowing too much slows it. Company tax moves share prices the day a budget passes.
2. **The economy moves everything you own.** Growth lifts shares, house prices and what your companies sell. Inflation moves interest, which sets mortgage costs.
3. **Wealth makes fame.** Expensive homes and vehicles can go viral, and joining the rich list always does.
4. **Fame opens doors.** It helps win elections, gets tycoons to answer, and brings sponsorships.

The economic model is a simplified game rule. Tax cuts and spending both have costs, and no set of policies is always right. Every company, tycoon and vehicle brand is invented.

- **Companies** are worth their cash, their people and several years of profit. Demand comes from reputation, quality, price, marketing and the economy, and gets harder to find as they grow. A loss-making company cuts staff. One that runs far past its overdraft needs your money or closes.
- **Listing** needs two years of trading, a profit and a value of $3M.
- **Presidents** cannot trade shares or take payouts, pass one budget a year, and serve two terms at most.
- **Children** can carry the family on after a death. They keep the companies, homes and shares, and pay 15% tax on the cash.

## Architecture

- **Engine:** pure functions that take a `GameState` and return a new one. The random seed is part of the state, so the same choices always give the same life.
- **Store:** every change goes through `act()`, which updates the screen and then saves.
- **Saves:** SQLite. `lives` holds one row per life with its state as JSON. `life_events` holds the story, one row per event, and each save only adds the new ones.
- **Changing the save format:** add to `MIGRATIONS` for table changes. For `GameState` changes, raise `SAVE_VERSION` and add a step to `upgradeState`.

## Writing style

Second person, past tense, short, dry and kind. Say what happened, then stop.
