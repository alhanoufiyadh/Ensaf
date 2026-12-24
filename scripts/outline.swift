import PDFKit
let d = PDFDocument(url: URL(fileURLWithPath: CommandLine.arguments[1]))!
var out: [Int] = []
func walk(_ o: PDFOutline) { for i in 0..<o.numberOfChildren { let c = o.child(at: i)!; if let p = c.destination?.page { out.append(d.index(for: p) + 1) } else { out.append(-1) }; walk(c) } }
if let r = d.outlineRoot { walk(r) }
print(out.map(String.init).joined(separator: ","))
