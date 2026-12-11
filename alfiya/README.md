# Find Santa: The Christmas Village Challenge

A Christmas match-3 game for the browser. No build step and no server needed.

**Play on this computer:** double-click `index.html`.

## Put it online with Render (free)

1. Create a repository on github.com named `find-santa`.
2. Choose **Add file > Upload files** and drag in everything *inside* this `find-santa` folder (`index.html` must be at the top level). Click **Commit changes**.
3. On render.com choose **New > Static Site** and connect the repository.
4. Leave **Build Command** empty, set **Publish Directory** to `.` and click **Create Static Site**.
5. Share the `onrender.com` link with students.

To update the game, upload the changed files to GitHub. Render republishes by itself.

## Easy changes

| Change | File |
|---|---|
| Questions | `js/questions.js` |
| Swaps per round, squares cleared per round, objects needed per decoration | top of `js/items.js` |
| Gift score levels | `js/scoring.js` |
| Reward names | top of `js/gift.js` |
