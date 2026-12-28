// Names dealt out: one is in the name field from the start. The second word is always an animal.
import { fitName } from './club'

const firsts = 'Wobbly Dizzy Fuzzy Sleepy Jolly Bouncy Sneaky Mighty Velvet Disco Turbo Cosmic Fancy Giddy Lucky Rowdy Salty Sunny Zippy Groovy Funky Jazzy Merry Plucky Spooky Wiggly Electric Golden Hasty Humble Lunar Marble Paper Rubber Silent Tiny Twirly Royal Cheeky Breezy'.split(' ')
const animals = 'Flamingo Walrus Otter Badger Lobster Penguin Llama Turtle Pigeon Moose Narwhal Gecko Toucan Yak Ferret Hedgehog Puffin Octopus Koala Panda Alpaca Wombat Lemur Platypus Raccoon Hamster Giraffe Ostrich Pelican Armadillo Axolotl Squid Jellyfish Newt Iguana Parrot Meerkat Sloth Capybara Lynx Tortoise Dolphin Seahorse Crab'.split(' ')
const one = (words: string[]) => words[Math.floor(Math.random() * words.length)]!
/** Any two words go together, but for the pairs that would crowd the field. */
export function dealName(): string {
  const name = `${one(firsts)} ${one(animals)}`
  return fitName(`${name}MM`) === `${name}MM` ? name : dealName() // with room to spare at the sides
}
