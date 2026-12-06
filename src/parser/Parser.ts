/**
 * Template parser
 * Converts token stream into ParseNode AST
 *
 * Features:
 * - Single-pass parsing
 * - Nested loop/conditional handling
 * - Jump address calculation for IF/UNLESS/ELSE
 * - Comprehensive error detection
 *
 * @module parser/Parser
 */

import type { ParseNode, SourceLoc } from '../types.js';
import { templateError } from './sourceMap.js';
import type { LocatedToken as Token } from './types.js';

/**
 * Read the source position off a token.
 *
 * Only tag nodes carry a position; text nodes are far more numerous and
 * nothing needs to point at them.
 *
 * @param token - Token the node is built from
 * @returns Source position, or undefined when the tokenizer supplied none
 */
function locOf(token: Token): SourceLoc | undefined {
  if (token.line === undefined) return undefined;

  const loc: SourceLoc = { line: token.line, col: token.col ?? 1 };
  if (token.file !== undefined) loc.file = token.file;

  return loc;
}

/**
 * Parser context for tracking parsing state
 */
interface ParserContext {
  /**
   * Current token index
   */
  pos: number;

  /**
   * Token array
   */
  tokens: Token[];

  /**
   * Template filename for error messages
   */
  filename?: string;

  /**
   * Whether TMPL_INCLUDE tags are forbidden.
   */
  noIncludes: boolean;
}

/**
 * Template parser
 * Converts tokens into ParseNode tree with jump addresses
 */
export class Parser {
  private context: ParserContext;

  /**
   * Create parser
   *
   * @param tokens - Token array from tokenizer
   * @param filename - Optional filename for error messages
   */
  constructor(tokens: Token[], filename?: string, noIncludes = false) {
    this.context = {
      pos: 0,
      tokens,
      filename,
      noIncludes
    };
  }

  /**
   * Parse tokens into ParseNode tree
   * Single-pass algorithm with jump address calculation
   *
   * A block parser consumes its own closing tag and throws when input ends
   * first, so a closing tag reaching this level has no opener.
   *
   * @returns ParseNode array (AST)
   */
  parse(): ParseNode[] {
    const nodes: ParseNode[] = [];

    while (this.context.pos < this.context.tokens.length) {
      nodes.push(this.parseToken(this.currentToken()));
      this.context.pos += 1;
    }

    return nodes;
  }

  /**
   * Parse single token into ParseNode
   *
   * @param token - Current token
   * @returns ParseNode
   * @throws Error for a closing or ELSE tag with no open block to belong to
   */
  private parseToken(token: Token): ParseNode {
    switch (token.type) {
      case 'TEXT':
        return { type: 'TEXT', content: token.content ?? '' };

      case 'VAR':
        return this.parseVarNode(token);

      case 'LOOP':
        return this.parseLoopNode(token);

      case 'IF':
      case 'UNLESS':
        return this.parseCondBlockNode(token, token.type);

      case 'INCLUDE':
        return this.parseIncludeNode(token);

      case 'ENDLOOP':
        throw this.error('Unexpected ENDLOOP without matching LOOP', token);

      case 'ELSE':
        throw this.error('Unexpected ELSE without matching IF/UNLESS', token);

      case 'ENDIF':
        throw this.error('Unexpected ENDIF without matching IF/UNLESS', token);
    }
  }

  /**
   * Parse VAR token
   */
  private parseVarNode(token: Token): ParseNode {
    // `escape` stays undefined when the tag carried no ESCAPE attribute, which
    // is what lets default_escape apply without overriding an explicit NONE.
    return {
      type: 'VAR',
      name: token.name ?? '',
      escape: token.escape,
      default: token.default,
      loc: locOf(token)
    };
  }

  /**
   * Parse LOOP token and its body
   */
  private parseLoopNode(token: Token): ParseNode {
    const loopName = token.name ?? '';
    const body: ParseNode[] = [];
    this.context.pos += 1;

    while (this.context.pos < this.context.tokens.length) {
      const currentToken = this.currentToken();

      if (currentToken.type === 'ENDLOOP') {
        return {
          type: 'LOOP',
          name: loopName,
          body,
          loc: locOf(token)
        };
      }

      body.push(this.parseToken(currentToken));
      this.context.pos += 1;
    }

    throw this.error(`Unclosed LOOP block for "${loopName}"`, token);
  }

  /**
   * Parse IF or UNLESS token and its body
   */
  private parseCondBlockNode(token: Token, blockType: 'IF' | 'UNLESS'): ParseNode {
    const conditionName = token.name ?? '';
    const consequent: ParseNode[] = [];
    const alternate: ParseNode[] = [];
    let inElse = false;

    this.context.pos += 1;

    while (this.context.pos < this.context.tokens.length) {
      const currentToken = this.currentToken();

      if (currentToken.type === 'ELSE') {
        if (inElse) {
          throw this.error(`Multiple ELSE blocks in ${blockType}`, currentToken);
        }
        inElse = true;
        this.context.pos += 1;
        continue;
      }

      if (currentToken.type === 'ENDIF') {
        // Perl requires </TMPL_IF> for TMPL_IF and </TMPL_UNLESS> for TMPL_UNLESS.
        if (currentToken.closes !== undefined && currentToken.closes !== blockType) {
          throw this.error(
            `found </TMPL_${currentToken.closes}> incorrectly terminating a <TMPL_${blockType}> (use </TMPL_${blockType}>)`,
            currentToken
          );
        }

        return {
          type: 'COND',
          name: conditionName,
          condition: blockType === 'IF' ? 'if' : 'unless',
          consequent,
          alternate: alternate.length > 0 ? alternate : undefined,
          loc: locOf(token)
        };
      }

      (inElse ? alternate : consequent).push(this.parseToken(currentToken));
      this.context.pos += 1;
    }

    throw this.error(`Unclosed ${blockType} block for "${conditionName}"`, token);
  }

  /**
   * Parse INCLUDE token
   *
   * Note: INCLUDE processing happens at template loading phase, not during parsing.
   * If we encounter an INCLUDE token here, it means include preprocessing wasn't done.
   * This should not happen in normal operation.
   */
  private parseIncludeNode(token: Token): ParseNode {
    if (this.context.noIncludes) {
      throw this.error(
        'HTML::Template : Illegal attempt to use TMPL_INCLUDE in template file : (includes: false)',
        token
      );
    }

    // INCLUDE tags are normally expanded during preprocessing.
    return { type: 'NOOP' };
  }

  /**
   * Build an error located at a token, in the template that contains it.
   *
   * @param message - What went wrong
   * @param token - Token the error is about
   * @returns Error to throw
   */
  private error(message: string, token: Token): Error {
    return templateError(message, { file: token.file ?? this.context.filename, line: token.line, col: token.col });
  }

  /**
   * Get the current token; callers check `pos` against the token count first.
   *
   * @returns Current token
   */
  private currentToken(): Token {
    return this.context.tokens[this.context.pos] as Token;
  }
}
