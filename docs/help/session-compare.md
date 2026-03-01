# Session Compare

Session comparison lets you view two conversations side by side, making it easy to compare different approaches, track how your prompting evolved, or review how different models responded to similar tasks.

## Starting a Comparison

There are two ways to begin a comparison:

- **From the sidebar** -- Right-click a session and select "Compare with..." then pick a second session
- **From the toolbar** -- Click the "Compare" button and use the session picker to choose both sessions

When comparison mode activates, the main pane splits into two side-by-side conversation views.

## Side-by-Side Layout

Each side of the comparison is a full conversation view with its own:

- Content type filter toolbar
- Scrollable message list
- Independent scroll position

This means you can filter one side to show only user/assistant text while the other side shows the full conversation with tool calls.

## Synced Scrolling

A toggle bar between the two panes lets you enable **synced scrolling**. When active:

- Scrolling one pane proportionally scrolls the other
- Both panes stay at roughly the same percentage through their respective conversations
- This is useful when comparing two sessions that follow a similar structure

Click the toggle to switch between "Synced Scroll ON" and "Synced Scroll OFF".

## Stats Comparison Bar

At the top of the comparison view, a stats bar shows key metrics for both sessions side by side:

- Total token count
- Estimated cost
- Message count
- Model breakdown

This lets you quickly see which approach was more efficient.

## Exiting Compare Mode

Click the **Exit Compare** button in the toolbar to return to the standard single-session view.
