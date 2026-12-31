# Guide to the Future Simulator

The page answers questions of this kind: if my numbers are roughly right, how could 2027 and 2028 turn out, and which of my choices would change that most? It cannot tell you what will happen. All pictures here show a made-up student.

## The first time, about 20 minutes

1. Unzip the folder to a normal place, such as Documents. Do not run it from inside the ZIP, and keep it out of your notes folder.
2. Double-click `Future Simulator.html`. It opens in your browser. If it does not, right-click it, choose Open with, and pick Edge or Chrome.
3. At the top is a line that says whose numbers these are. Click the ten links below it one after the other. Each one takes you to its input.

![The top of the page: none of the inputs is yours yet, and ten links to the inputs to replace first](pictures/start.png)

A range has three boxes: the lowest, the most likely and the highest value that you can believe. If you are unsure, make it wider. When an example happens to fit you, press **It's right for me**, so that it counts as yours.

![An input with three boxes: lowest, most likely and highest](pictures/range.png)

Where to find the ten:

| Input | Where to look |
|---|---|
| Grade average so far | Your university's grade page, on the 10-point scale. The credits behind it are the next input |
| Planned graduation month | Your study plan, or what your faculty office says |
| Tutoring students | How many you want to teach, not only how many you have now |
| Price of a lesson hour | What you are paid now, up to what you could ask from a new student |
| Living cost | Your last months of spending. A money file can fill this in, see below |
| Family support | What reaches you in a month. Tuition that your family pays directly does not belong here |
| Savings on 1 January 2027 | Bank and cash together |
| Programmes | Untick what you would not apply to. The chances are guesses, so change them to your own |
| Cash needed before leaving | Visa, ticket, deposit, first month. Programme pages often state an amount |
| Hours left in a term week | A normal week minus class, sleep, meals, travel and rest |

When you are done, press **Save inputs** and keep the file. The page also remembers your inputs, but only in this browser on this computer.

## Read the results

"16 out of 100" means that 16 of 100 played versions ended that way, with your inputs. It is not your chance in real life.

![Where the versions stand at the end of 2028, and how many reach each goal](pictures/results.png)

- The dark band in a chart holds 5 in 10 versions, the light one 8 in 10. The line is the middle version.
- The ± covers only the chance in playing. Press **Play again with new luck** and see what stays. Wrong inputs can move a result far more.
- At the bottom, **Look inside one version** tells one possible course month by month. It is there to check whether the model makes sense to you. If something in it could never happen to you, look for the input behind it.

## Try out a choice

Open **Compare plans**. A plan is your inputs with one or more changes, for example five students instead of three. Rename or remove the two examples and add your own with **Add a change…**.

![A plan next to your inputs, with the difference for each result](pictures/plans.png)

Below each figure stands the difference from your inputs. All plans get exactly the same luck, so the difference comes from your change. "No clear difference" means what it says: do not choose by that row.

The page only knows the costs that it has inputs for. Two more students take hours away from study and applications here, but the page has no idea of being tired.

## Find out what matters most

Open **What matters most** and pick a result. It takes about ten seconds.

![The inputs that move the result most, longest bar first](pictures/rank.png)

The first list holds what you do not know. A long bar at the top is worth an hour of asking around, because a narrower range there clears up the picture more than anything else. The second list holds what you decide. The long bars there are the choices worth your time.

## Once a month, about 5 minutes

1. Open **Forecast and outcome**. The first time, press **Keep this forecast**. It is stored with its date and never changes afterwards.
2. After each month, write down your savings, your own income and your grade average. Leave out what you do not know.
3. Press **Save the record** and keep the file, because clearing the browser's data deletes the forecasts.

![A kept forecast, with a dot for what happened in each month](pictures/forecast.png)

The dots are what happened. A good forecast has about 8 in 10 of them inside its band. If far fewer are, your ranges were too narrow or in the wrong place.

## Save a note for Obsidian

**Save as a note** makes a text note with today's date in its name. It holds the results, your plans, the ranking and every input with where it comes from. It takes about ten seconds, so keep the tab in front until it is done. The note lands in your downloads folder.

The page cannot reach your notes. If you want to keep the note there, move the file into the vault yourself, for example into `wiki/me`. To undo that, delete the note. It holds your numbers, so treat it like the rest of your vault. Press **Save inputs** as well if you want to go on from the same point later, because the page cannot read the note.

## Take your living cost from a money file

The money cockpit writes a file named `money-summary.json`. Press **Load inputs** and choose it. The page takes the spending of up to twelve whole months and sets your living cost to the lowest, the middle and the highest month. It needs at least three whole months. **Undo** takes it back.

Lower the result if tuition or one big purchase is in that spending. Income in the file is not used, because the file does not say how much of it came from your family. To try this first, load `Example money-summary.json` from the examples folder.

## When something is odd

| What you see | What to do |
|---|---|
| Your numbers are gone | You may be in another browser, or its data was cleared. Press **Load inputs** and choose your saved file |
| An input is marked in red | The results still use your last valid numbers. The red text says what is wrong |
| A number like 1.500 is refused | It could mean 1.5 or 1500. Money is counted in millions, so type 1.5 |
| A result moves a little after every new play | That is chance. Choose 50,000 versions if it bothers you |
| Everything looks too good or too bad | Look inside one version, and check living cost, family support and lesson price first |

To remove the tool, press **Back to the examples**, remove your kept forecasts and months, and delete the folder.
