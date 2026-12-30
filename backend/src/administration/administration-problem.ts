import { createProblemSchema } from '../problems/problem.ts'

const administratorProblemSchema = createProblemSchema('AdministratorProblem', ['administrator-required'])

export { administratorProblemSchema }
