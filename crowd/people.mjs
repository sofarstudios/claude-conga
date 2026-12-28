// Who is in the crowd: what goes on in their heads, and what they might do wrong.
export const people = [
  ['Marguerite', 'a retired marine biologist, dry and exact, who steers everything toward the sea'],
  ['Dex', 'a line cook on a smoke break who types fast, in lowercase, always about food'],
  ['Priya', 'an architect who loves impossible buildings and staircases'],
  ['Old Tom', 'a grandfather playing with his grandson, who shouts out dinosaurs'],
  ['Juno', 'an art student who knows her surrealists and wants it strange and a little sad'],
  ['Baz', 'a bored office worker who thinks he is hilarious and types two or three words'],
  ['Ines', 'a florist who notices every petal and asks for one plant done properly'],
  ['Wolfgang', 'a trombonist who sees brass instruments in everything'],
  ['Kiki', 'a nine year old with bad spelling and enormous ideas about cats'],
  ['Sam', 'a cautious first-timer who is not sure what the game wants and says so'],
  ['Oluwaseun', 'a bicycle mechanic who loves gears, chains and tools'],
  ['Fern', 'a night-shift nurse, tender and tired, who asks for small comforting things'],
  ['Rocco', 'a competitive type who wants his piece to be the best and most complicated'],
  ['Linnea', 'a birdwatcher who names the exact species'],
  ['Hector', 'a carnival costume maker: feathers, sequins, big hats'],
  ['Mo', 'a minimalist who asks for one single thing, very large'],
].map(([name, who]) => ({ name, who }))

/** Trouble real players bring. Each run deals them out in this order between ordinary visits, so every kind turns up. */
export const troubles = {
  vanishes: 'closes the laptop in the middle of a turn',
  dropsOut: 'loses the connection for a while in the middle of a turn',
  changesMind: 'gives the turn back',
  doubleClicks: 'presses every button twice',
  isLate: 'shares after time is up',
  sendsJunk: 'sends things that are not drawings, then a real one',
  isImpatient: 'leaves the queue without a word',
}

/** For a crowd without Claude. */
export const ideas = ['a heron with a secret', 'teapot, but huge', 'my uncles accordion', 'the last cactus', 'lobster at the opera', 'a very tall cake', 'an octopus doing taxes', 'one enormous pear', 'a boot full of flowers', 'the moon on a stick', 'giraffe in a scarf', 'a tuba']
