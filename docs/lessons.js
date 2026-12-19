export const lessons=[
['Control the center','start','Play a pawn two squares to control d5 and f5.','Look at the pawn in front of your king.','e2e4','The e-pawn claims space and opens paths for your bishop and queen.'],
['Develop with tempo','e4 e5','Develop a knight and attack the pawn on e5.','The knight on g1 can reach three squares.','g1f3','Your knight attacks the central pawn and clears a square for castling.'],
['Defend and develop','e4 e5 Nf3','Black to move. Defend e5 with a knight.','Use your queenside knight.','b8c6','The knight protects e5 and puts pressure on d4.'],
['Aim at f7','e4 e5 Nf3 Nc6','Point your light-squared bishop at f7.','Move the bishop from f1 onto the c-file.','f1c4','This is the Italian Game. Early on, only the black king defends f7.'],
['Castle safely','e4 e5 Nf3 Nc6 Bc4 Bc5','Castle kingside by moving your king two squares.','Pick e1 and then g1.','e1g1','Your king is behind its pawns and the rook joins the center. You cannot castle out of, through, or into check.'],
['En passant','e4 a6 e5 d5','Capture the pawn that just moved two squares, as though it moved one.','The destination is empty. Try the square behind the d5 pawn.','e5d6','En passant is available only immediately after that two-square move.'],
['Promotion','7k/1P6/8/8/8/8/8/6K1 w - - 0 1','Promote the pawn into a queen.','Push b7 one square and choose Queen.','b7b8q','On the last rank a pawn becomes a queen, rook, bishop or knight. Here the new queen also gives check.'],
['Royal fork','3k3q/8/8/4N3/8/8/8/6K1 w - - 0 1','Use your knight to check the king and attack the queen at the same time.','Look for a jump to the seventh rank on the kingside.','e5f7','The king must answer the check, leaving the queen under attack.'],
['Pin the knight','4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1','Pin the knight on c6 to its king with your bishop.','Trace a diagonal from e8 through c6.','f1b5','The knight cannot legally move because it would expose the king to check.'],
['Back-rank mate','6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1','Deliver checkmate in one with the rook.','The black pawns block every escape toward the seventh rank.','a1a8','The rook covers the entire back rank. No black piece can block the check.'],
['Stop the quick mate','e4 e5 Bc4 Nc6 Qh5','Black to move. Block the attack on f7 with a pawn and attack the queen.','Move your g-pawn one square.','g7g6','The queen must move. The diagonal from h5 to f7 is blocked.'],
['Finish the attack','e4 e5 Bc4 Nc6 Qh5 Nf6','White to move. Find the queen move that ends the game.','Your bishop on c4 protects the target.','h5f7','The queen on f7 is protected. The black king has no safe escape.']
]
export function position(c,s){
 if(s.includes('/'))c.load(s)
 else if(s!=='start')for(const m of s.split(' '))c.move(m)
 return c
}
