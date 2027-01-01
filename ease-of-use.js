export function boardInvitation(value) {
  const code = String(value || '').trim().toUpperCase();
  return /^(?:[A-Z0-9]{8}|[A-F0-9]{32})$/.test(code) ? code : '';
}

export function boardLinkAudience(board) {
  if (board.visibility === 'private' && !board.unit_id) {
    return 'People who already have access can open this private board link. Their board and section permissions apply.';
  }
  const closed = board.frozen || ['paused','ended'].includes(board.presentation?.classroom?.status) ||
    (board.deadline && Date.parse(board.deadline) <= Date.now());
  const action = board.visibility === 'read' && !board.unit_id ? 'view' : closed ? 'open the board while contributions are closed' :
    board.submissions_only ? 'submit posts through the board’s submission form' : 'contribute';
  const audience = board.unit_id ? 'Signed-in members with access to the organisation unit' :
    board.organisation_id ? 'Signed-in members of the organisation' : 'People signed in with a registered account';
  return audience + ' can ' + action + '. Invitations and existing memberships may grant different permissions.';
}
