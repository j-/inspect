import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { type FC, memo } from 'react';
import { codeTypography } from '#/theme';

export type ObjectViewStringProps = {
  value: string;
};

const isURL = (maybeURL: string): boolean => {
  // Avoid constructing and throwing a URL error for every ordinary string.
  if (!maybeURL.includes(':')) return false;
  try {
    const url = new URL(maybeURL);
    return maybeURL === url.href;
  } catch {
    return false;
  }
};

const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : undefined;

// Keep the last visible character, trailing whitespace and closing quote together.
const splitStringLiteral = (value: string) => {
  const visibleText = value.trimEnd() || value;
  const lastGrapheme = graphemes?.segment(visibleText).containing(visibleText.length - 1);
  const splitAt = lastGrapheme?.index ?? visibleText.search(/.$/su);

  if (splitAt <= 0) {
    return { prefix: '', ending: JSON.stringify(value) };
  }

  // Escape each part separately and remove the two quotes at the split.
  return {
    prefix: JSON.stringify(value.slice(0, splitAt)).slice(0, -1),
    ending: JSON.stringify(value.slice(splitAt)).slice(1),
  };
};

export const ObjectViewString: FC<ObjectViewStringProps> = memo(({ value }) => {
  const { prefix, ending } = splitStringLiteral(value);
  const literal = (
    <>
      {prefix}
      <span style={{ whiteSpace: 'pre' }}>{ending}</span>
    </>
  );

  return (
    <Typography
      component="span"
      style={codeTypography}
      color="primary"
      sx={{ whiteSpace: 'pre-wrap' }}
    >
      {isURL(value) ? <Link href={value}>{literal}</Link> : literal}
    </Typography>
  );
});

ObjectViewString.displayName = 'ObjectViewString';
