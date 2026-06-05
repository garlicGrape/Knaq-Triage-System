'use client';
import Avatar from '@mui/material/Avatar';
import Tooltip from '@mui/material/Tooltip';

function initials(name: string) {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function UserAvatar({ name, size = 32 }: { name: string; size?: number }) {
  return (
    <Tooltip title={name} arrow>
      <Avatar sx={{ width: size, height: size, fontSize: size * 0.4, bgcolor: 'secondary.main' }}>
        {initials(name)}
      </Avatar>
    </Tooltip>
  );
}
