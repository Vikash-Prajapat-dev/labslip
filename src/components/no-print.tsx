/** On screens that show unverified results: the browser's Print gives a blank page. */
export function NoPrint() {
  return <style>{"@media print { main { display: none !important } }"}</style>;
}
