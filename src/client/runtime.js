/**
 * React access for the bundled Client module.
 *
 * The DSH Client loader hands React to a plugin only through the factory's
 * `require` argument; the artifact must not import React (or any other Client
 * package) as a module. Components therefore read React from this one binding.
 * The binding happens once, before `apply` registers anything.
 *
 * @module runtime
 */

/** @type {typeof import('react') | null} */
let React = null

/**
 * Bind the loader-provided React instance.
 * @param {typeof import('react') | null | undefined} value - the `react` module.
 * @returns {void}
 */
export function bindReact(value) {
  if (value === null || value === undefined) {
    throw new Error('knowledge-network: the Client loader did not provide React')
  }
  React = value
}

/**
 * Read the bound React instance.
 * @returns {typeof import('react')} the module table's React.
 */
export function getReact() {
  if (React === null) throw new Error('knowledge-network: React is not bound')
  return React
}

/**
 * Read the bound React instance under the component-facing name.
 * @returns {typeof import('react')} the module table's React.
 */
export function useReact() {
  return getReact()
}

/**
 * JSX factory (esbuild's classic transform targets this function).
 * @param {*} type - element type.
 * @param {object | null} props - element props.
 * @param {...*} children - child nodes.
 * @returns {*} React element.
 */
export function h(type, props, ...children) {
  return getReact().createElement(type, props, ...children)
}

/**
 * JSX fragment factory.
 * @param {{ children?: * }} props - fragment props.
 * @returns {*} the fragment's children.
 */
export function Fragment(props) {
  return props.children
}
