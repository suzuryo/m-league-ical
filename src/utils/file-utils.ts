/**
 * Save content to a file
 * @param filename - Relative or absolute filename
 * @param content - Content to write to the file
 */
export async function saveToFile(
  filename: string,
  content: string,
): Promise<void> {
  await Bun.write(filename, content)
  console.log(`Saved to ${filename}`)
}
