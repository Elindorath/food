import { Badge } from './badge'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    size: {
      control: 'select',
      options: ['small', 'medium', 'large'],
    },
    variant: {
      control: 'select',
      options: ['primary', 'success', 'error', 'warning', 'info'],
    },
  },
  component: Badge,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Atoms/Badge',
} satisfies Meta<typeof Badge>

export default meta

type Story = StoryObj<typeof Badge>

const Primary: Story = {
  args: {
    children: 'Primary',
    size: 'medium',
    variant: 'primary',
  },
}

const Success: Story = {
  args: {
    children: 'Success',
    size: 'medium',
    variant: 'success',
  },
}

const ErrorStory: Story = {
  args: {
    children: 'Error',
    size: 'medium',
    variant: 'error',
  },
}

const Warning: Story = {
  args: {
    children: 'Warning',
    size: 'medium',
    variant: 'warning',
  },
}

const Info: Story = {
  args: {
    children: 'Info',
    size: 'medium',
    variant: 'info',
  },
}

const Small: Story = {
  args: {
    children: 'Small',
    size: 'small',
    variant: 'primary',
  },
}

const Large: Story = {
  args: {
    children: 'Large',
    size: 'large',
    variant: 'primary',
  },
}

const AllVariants: Story = {
  parameters: {
    layout: 'padded',
  },
  render: () => {
    return (
      <>
        <Badge variant="primary">
          {'Primary'}
        </Badge>
        <Badge variant="success">
          {'Success'}
        </Badge>
        <Badge variant="error">
          {'Error'}
        </Badge>
        <Badge variant="warning">
          {'Warning'}
        </Badge>
        <Badge variant="info">
          {'Info'}
        </Badge>
      </>
    )
  },
}

export { AllVariants, ErrorStory as Error, Info, Large, Primary, Small, Success, Warning }
