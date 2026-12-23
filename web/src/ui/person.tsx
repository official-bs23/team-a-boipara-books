/** A person's name with a round mark of the first letter; the mark is only for the eye. */
export function Person({ name }: { name: string }) {
  const letter = Array.from(name)[0] ?? '';
  const shade = Array.from(name).reduce((sum, character) => sum + (character.codePointAt(0) ?? 0), 0) % 5;
  return (
    <span className="person">
      <span className={`person-mark person-${shade}`} aria-hidden="true">
        {letter}
      </span>
      <span>{name}</span>
    </span>
  );
}
