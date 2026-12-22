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

## Architecture

- **Engine:** pure functions that take a `GameState` and return a new one. The random seed is part of the state, so the same choices always give the same life.
- **Store:** every change goes through `act()`, which updates the screen and then saves.
- **Saves:** SQLite. `lives` holds one row per life with its state as JSON. `life_events` holds the story, one row per event, and each save only adds the new ones.
- **Changing the save format:** add to `MIGRATIONS` for table changes. For `GameState` changes, raise `SAVE_VERSION` and add a step to `upgradeState`.

## Writing style

Second person, past tense, short, dry and kind. Say what happened, then stop.
