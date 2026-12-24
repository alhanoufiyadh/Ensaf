// Hidden from people and assistive technology; filled in only by automated form fillers.
export function Honeypot() {
  return (
    <div aria-hidden="true" className="sr-only">
      <label>
        Website {/* i18n-ignore: never shown or read aloud */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );
}
