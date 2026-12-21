import { assertIdentifier, assertOptionalOneOf, assertRecord, assertSqlText, assertText, fail, failOnFirst, isRecord } from './definition-checks.ts'

const ARGUMENT_MODES = new Set(['in', 'inout', 'out', 'variadic'])

// Whether `OUT` or `INOUT` arguments give the result type.
function hasOutputArguments(functionArguments: unknown) {
  return Array.isArray(functionArguments) && (functionArguments as unknown[]).some((argument) => {
    return isRecord(argument) && (argument.mode === 'out' || argument.mode === 'inout')
  })
}

// The checks of one argument that do not depend on the others.
function validateArgument(argument: unknown, argumentLabel: string) {
  assertRecord(argument, argumentLabel)

  const mode = argument.mode ?? 'in'

  assertOptionalOneOf(mode, ARGUMENT_MODES, `${argumentLabel} mode`)

  if (argument.name !== undefined) {
    assertIdentifier(argument.name, `${argumentLabel} name`)
  }

  assertText(argument.type, `${argumentLabel} type`)

  if (mode === 'out' && argument.default !== undefined) {
    fail(argumentLabel, 'cannot have a default: only input arguments can')
  }

  return { argument, argumentLabel, mode }
}

function validateArguments(functionArguments: unknown, label: string) {
  if (functionArguments === undefined) {
    return
  }

  if (!Array.isArray(functionArguments)) {
    fail(`${label} arguments`, 'must be an array')
  }

  // OUT arguments are not passed to the call: they take no part in the order of input arguments.
  const inputs = (functionArguments as unknown[]).map((argument, index) => {
    return validateArgument(argument, `${label} arguments[${index}]`)
  }).filter(({ mode }) => {
    return mode !== 'out'
  })

  validateInputOrder(inputs)
}

// A VARIADIC argument comes last, and the input arguments after one with a default have one too.
function validateInputOrder(inputs: Array<ReturnType<typeof validateArgument>>) {
  let hasPreviousDefault = false
  let hasPreviousVariadic = false

  for (const { argument, argumentLabel, mode } of inputs) {
    const hasDefault = argument.default !== undefined

    failOnFirst([
      { isBroken: hasPreviousVariadic, label: argumentLabel, message: 'cannot follow a VARIADIC argument: only OUT arguments can' },
      { isBroken: hasPreviousDefault && !hasDefault, label: argumentLabel, message: 'needs a default, as it follows an input argument with one' },
    ])

    if (hasDefault) {
      assertSqlText(argument.default, `${argumentLabel} default`)
    }

    hasPreviousDefault ||= hasDefault
    hasPreviousVariadic = mode === 'variadic'
  }
}

export { hasOutputArguments, validateArguments }
