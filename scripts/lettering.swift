// Turns the start button's words, and the letters names are made of, into outlines, so that nobody needs the font. Needs a Mac with Prompt installed.
// After changing the words here and in config.ts: swift scripts/lettering.swift > hooks/lettering.ts
import CoreText
import Foundation

let words: [(String, String, Double)] = [("Get In Line", "Prompt-SemiBold", 30.0), ("Loading", "Prompt-SemiBold", 30.0)]
func n(_ v: CGFloat) -> String { String(Int(v.rounded())) }

print("// Made by scripts/lettering.swift from Prompt (© 2015 Cadson Demak, SIL Open Font License 1.1). Capitals, 1000 to the em.")
print("export const LETTERING: Record<string, { width: number; high: number; d: string }> = {")
for (text, name, tracking) in words {
  let font = CTFontCreateWithName(name as CFString, 1000, nil)
  guard CTFontCopyPostScriptName(font) as String == name else { fatalError("\(name) is not installed") }
  let looks: [NSAttributedString.Key: Any] = [NSAttributedString.Key(kCTFontAttributeName as String): font, NSAttributedString.Key(kCTKernAttributeName as String): NSNumber(value: tracking)]
  let line = CTLineCreateWithAttributedString(NSAttributedString(string: text.uppercased(), attributes: looks))
  let all = CGMutablePath()
  for run in CTLineGetGlyphRuns(line) as! [CTRun] {
    for i in 0..<CTRunGetGlyphCount(run) {
      var glyph = CGGlyph(), at = CGPoint()
      CTRunGetGlyphs(run, CFRange(location: i, length: 1), &glyph)
      CTRunGetPositions(run, CFRange(location: i, length: 1), &at)
      if let path = CTFontCreatePathForGlyph(font, glyph, nil) { all.addPath(path, transform: CGAffineTransform(translationX: at.x, y: at.y)) }
    }
  }
  // Measured from the ink itself, so that the words can be centred exactly.
  let box = all.boundingBoxOfPath, high = CTFontGetCapHeight(font)
  func p(_ q: CGPoint) -> String { "\(n(q.x - box.minX)) \(n(high - q.y))" }
  var d = ""
  all.applyWithBlock { e in
    let q = e.pointee.points
    switch e.pointee.type {
    case .moveToPoint: d += "M\(p(q[0]))"
    case .addLineToPoint: d += "L\(p(q[0]))"
    case .addQuadCurveToPoint: d += "Q\(p(q[0])) \(p(q[1]))"
    case .addCurveToPoint: d += "C\(p(q[0])) \(p(q[1])) \(p(q[2]))"
    default: d += "Z"
    }
  }
  print("  '\(text)': { width: \(n(box.width)), high: \(n(high)), d: '\(d)' },")
}
print("}")

// The same letters one by one: how far each moves the pen, and its outline.
let font = CTFontCreateWithName("Prompt-SemiBold" as CFString, 1000, nil), high = CTFontGetCapHeight(font)
print("/** Letter by letter, for names; as high as the words above. */")
print("export const LETTERS: Record<string, [wide: number, d: string]> = {")
for letter in "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 -'’.!?&ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝŒŠŽ" {
  var unit = Array(String(letter).utf16), glyph = CGGlyph(), step = CGSize()
  guard unit.count == 1, CTFontGetGlyphsForCharacters(font, &unit, &glyph, 1) else { continue }
  CTFontGetAdvancesForGlyphs(font, .horizontal, &glyph, &step, 1)
  var d = ""
  func p(_ q: CGPoint) -> String { "\(n(q.x)) \(n(high - q.y))" }
  CTFontCreatePathForGlyph(font, glyph, nil)?.applyWithBlock { e in
    let q = e.pointee.points
    switch e.pointee.type {
    case .moveToPoint: d += "M\(p(q[0]))"
    case .addLineToPoint: d += "L\(p(q[0]))"
    case .addQuadCurveToPoint: d += "Q\(p(q[0])) \(p(q[1]))"
    case .addCurveToPoint: d += "C\(p(q[0])) \(p(q[1])) \(p(q[2]))"
    default: d += "Z"
    }
  }
  print("  \"\(letter)\": [\(n(step.width + 30)), '\(d)'],")
}
print("}")
