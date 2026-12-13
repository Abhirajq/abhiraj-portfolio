/** Synthetic teaching example for the public case study. */
export const evaluationBundle = {
  title: "The missing final record",
  task: "Read every record in a text file, including the last one when the file ends without a newline.",
  input: "amber\ncedar",
  observed: '["amber"]',
  expected: '["amber", "cedar"]',
  trajectory: [
    { action: "Reproduce the missing row", evidence: "Run the parser on the two-record file without a final newline. Only amber is returned." },
    { action: "Trace the dropped record", evidence: "The parser always discards the last split item. With a final newline that item is empty. Without one it contains cedar.", code: 'records = text.split("\\n")[:-1]' },
    { action: "Change the parser", evidence: "Read complete lines and keep the final record even when it has no terminator.", code: "records = text.splitlines()" },
  ],
  checks: [
    { name: "File ends after cedar", before: "Fail", after: "Pass" },
    { name: "File ends with a newline", before: "Pass", after: "Pass" },
  ],
  rubric: [
    { criterion: "Reproduce the defect", evidence: "The failing input isolates the missing newline and shows which record disappears." },
    { criterion: "Keep the patch focused", evidence: "The change replaces the line-splitting expression without changing the record format." },
    { criterion: "Check for regressions", evidence: "The same two records are checked with and without a trailing newline." },
  ],
};
