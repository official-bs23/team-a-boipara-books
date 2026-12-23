/** A round mark with the first letter of a name; it is only for the eye. */
export function PersonMark({ name }: { name: string }) {
  const letter = Array.from(name)[0] ?? '';
  const shade = Array.from(name).reduce((sum, character) => sum + (character.codePointAt(0) ?? 0), 0) % 5;
  return (
    <span className={`person-mark person-${shade}`} aria-hidden="true">
      {letter}
    </span>
  );
}

/** A person's name with their mark. */
export function Person({ name }: { name: string }) {
  return (
    <span className="person">
      <PersonMark name={name} />
      <span>{name}</span>
    </span>
  );
}
